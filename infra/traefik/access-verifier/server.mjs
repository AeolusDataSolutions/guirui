// Cloudflare Access JWT verifier for Traefik forwardAuth. Node 22, built-ins only.
// 200 = valid Cf-Access-Jwt-Assertion, 403 = missing/invalid, 503 = no signing keys loaded.
import crypto from "node:crypto"
import http from "node:http"
import { pathToFileURL } from "node:url"

const HOUR_MS = 60 * 60 * 1000
const decode = (part) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"))
const fail = (reason) => ({ ok: false, reason })

export function parseJwks(json) {
  const entries = Array.isArray(json?.keys) ? json.keys : []
  return new Map(
    entries.flatMap((jwk) => {
      if (jwk?.kty !== "RSA" || typeof jwk.kid !== "string" || !jwk.kid) return []
      try {
        return [[jwk.kid, crypto.createPublicKey({ key: jwk, format: "jwk" })]]
      } catch {
        return []
      }
    }),
  )
}

function checkClaims(claims, { issuer, audiences, now, skewSeconds }) {
  if (claims === null || typeof claims !== "object") return "bad-claims"
  if (claims.iss !== issuer) return "bad-issuer"
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!aud.some((tag) => audiences.includes(tag))) return "bad-audience"
  if (typeof claims.exp !== "number") return "missing-exp"
  if (now > claims.exp + skewSeconds) return "expired"
  if (claims.nbf !== undefined && !(now >= claims.nbf - skewSeconds)) return "not-yet-valid"
  return null
}

export function verifyAccessJwt(
  token,
  { keys, issuer, audiences, now = Date.now() / 1000, skewSeconds = 60 },
) {
  if (typeof token !== "string") return fail("malformed")
  const parts = token.split(".")
  if (parts.length !== 3) return fail("malformed")
  try {
    const header = decode(parts[0])
    if (header?.alg !== "RS256") return fail("bad-alg")
    const key = keys.get(header.kid)
    if (!key) return fail("unknown-kid")
    const signed = Buffer.from(`${parts[0]}.${parts[1]}`)
    if (!crypto.verify("RSA-SHA256", signed, key, Buffer.from(parts[2], "base64url"))) {
      return fail("bad-signature")
    }
    const claims = decode(parts[1])
    const problem = checkClaims(claims, { issuer, audiences, now, skewSeconds })
    return problem ? fail(problem) : { ok: true, claims }
  } catch {
    return fail("malformed")
  }
}

export const normalizeTeamDomain = (value) => value.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")

export function createServer({
  teamDomain,
  audiences,
  prodAdminAudiences = [],
  certsUrl = `https://${teamDomain}/cdn-cgi/access/certs`,
  port = 8080,
  host = "0.0.0.0",
  refreshMs = HOUR_MS,
  refetchCooldownMs = 30_000,
  log = (line) => console.log(line),
}) {
  const issuer = `https://${teamDomain}`
  let keys = new Map()
  let lastFetch = 0
  let inflight = null
  let timer = null

  const load = async () => {
    lastFetch = Date.now()
    try {
      const res = await fetch(certsUrl, { signal: AbortSignal.timeout(5000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const parsed = parseJwks(await res.json())
      if (parsed.size === 0) throw new Error("no usable RSA keys in JWKS")
      keys = parsed
    } catch (err) {
      log(`jwks fetch failed (keeping ${keys.size} cached keys): ${err.message}`)
    }
  }
  const refresh = () => (inflight ??= load().finally(() => (inflight = null)))
  const refetchAllowed = () => Date.now() - lastFetch >= refetchCooldownMs

  const check = (token, allowedAudiences) =>
    verifyAccessJwt(token, { keys, issuer, audiences: allowedAudiences })

  async function decide(token, allowedAudiences) {
    if (allowedAudiences.length === 0) return { status: 403, reason: "no-audiences" }
    if (keys.size === 0 && refetchAllowed()) await refresh()
    if (keys.size === 0) return { status: 503, reason: "no-keys" }
    let result = check(token, allowedAudiences)
    if (result.reason === "unknown-kid" && refetchAllowed()) {
      await refresh()
      result = check(token, allowedAudiences)
    }
    return result.ok ? { status: 200 } : { status: 403, reason: result.reason }
  }

  const reply = (res, status, body = "") => {
    res.writeHead(status, { "content-type": "text/plain" })
    res.end(body)
  }

  const handler = async (req, res) => {
    if (req.url === "/healthz") return reply(res, keys.size > 0 ? 200 : 503, keys.size > 0 ? "ok" : "no keys")
    const allowedAudiences = req.url === "/verify/prod-admin" ? prodAdminAudiences : audiences
    const token = req.headers["cf-access-jwt-assertion"]
    const { status, reason } = token ? await decide(token, allowedAudiences) : { status: 403, reason: "missing-token" }
    if (status !== 200) {
      log(`reject ${status} ${reason} ${req.method} ${req.headers["x-forwarded-host"] ?? "-"} ${req.headers["x-forwarded-uri"] ?? "-"}`)
    }
    reply(res, status, status === 403 ? "forbidden" : "")
  }

  const server = http.createServer((req, res) =>
    handler(req, res).catch((err) => {
      log(`handler error: ${err.message}`)
      reply(res, 503)
    }),
  )

  return {
    server,
    async start() {
      await refresh()
      timer = setInterval(refresh, refreshMs)
      timer.unref()
      await new Promise((resolve) => server.listen(port, host, resolve))
    },
    async stop() {
      clearInterval(timer)
      server.closeAllConnections?.()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}

function configFromEnv(env) {
  const teamDomain = normalizeTeamDomain(env.CF_ACCESS_TEAM_DOMAIN ?? "")
  const audiences = (env.CF_ACCESS_AUD ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  const prodAdminAudiences = (env.CF_ACCESS_PROD_ADMIN_AUD ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  if (!teamDomain) throw new Error("CF_ACCESS_TEAM_DOMAIN is required (e.g. guirui.cloudflareaccess.com)")
  if (audiences.length === 0) throw new Error("CF_ACCESS_AUD is required (comma-separated AUD tags)")
  return {
    teamDomain,
    audiences,
    prodAdminAudiences,
    port: Number(env.PORT) || 8080,
    ...(env.CF_ACCESS_CERTS_URL ? { certsUrl: env.CF_ACCESS_CERTS_URL } : {}),
  }
}

async function main() {
  let config
  try {
    config = configFromEnv(process.env)
  } catch (err) {
    console.error(`access-verifier: ${err.message}`)
    process.exit(1)
  }
  const verifier = createServer(config)
  await verifier.start()
  console.log(`access-verifier listening on :${config.port} for ${config.teamDomain}`)
  process.on("SIGTERM", () => verifier.stop().then(() => process.exit(0)))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
