// Run with: node --test scripts/tests/access-verifier.test.mjs
import assert from "node:assert/strict"
import crypto from "node:crypto"
import http from "node:http"
import { test } from "node:test"

import {
  createServer,
  parseJwks,
  verifyAccessJwt,
} from "../../infra/traefik/access-verifier/server.mjs"

const TEAM = "guirui.cloudflareaccess.com"
const ISSUER = `https://${TEAM}`
const AUD = "aud-tag-1"
const NOW = 1_800_000_000

const b64 = (value) =>
  Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url")

const makeKey = (kid) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 })
  return { kid, privateKey, publicKey, jwk: { ...publicKey.export({ format: "jwk" }), kid } }
}

const sign = (key, claims, header = {}) => {
  const head = b64({ alg: "RS256", typ: "JWT", kid: key.kid, ...header })
  const input = `${head}.${b64(claims)}`
  const sig = crypto.sign("RSA-SHA256", Buffer.from(input), key.privateKey).toString("base64url")
  return `${input}.${sig}`
}

const goodClaims = (overrides = {}) => ({
  iss: ISSUER,
  aud: [AUD],
  exp: NOW + 3600,
  nbf: NOW - 10,
  ...overrides,
})

const key = makeKey("kid-1")
const otherKey = makeKey("kid-1")
const keys = new Map([["kid-1", key.publicKey]])
const opts = { keys, issuer: ISSUER, audiences: [AUD], now: NOW }
const verify = (token, extra = {}) => verifyAccessJwt(token, { ...opts, ...extra })

test("valid token passes and returns claims", () => {
  const result = verify(sign(key, goodClaims()))
  assert.equal(result.ok, true)
  assert.equal(result.claims.iss, ISSUER)
})

test("aud as string passes", () => {
  assert.equal(verify(sign(key, goodClaims({ aud: AUD }))).ok, true)
})

test("aud array containing a configured tag among others passes", () => {
  assert.equal(verify(sign(key, goodClaims({ aud: ["x", AUD] }))).ok, true)
})

test("wrong aud is rejected", () => {
  assert.equal(verify(sign(key, goodClaims({ aud: ["other"] }))).ok, false)
})

test("wrong iss is rejected", () => {
  assert.equal(verify(sign(key, goodClaims({ iss: "https://evil.example.com" }))).ok, false)
})

test("expired beyond skew is rejected", () => {
  assert.equal(verify(sign(key, goodClaims({ exp: NOW - 61 }))).ok, false)
})

test("expired within skew passes", () => {
  assert.equal(verify(sign(key, goodClaims({ exp: NOW - 30 }))).ok, true)
})

test("missing exp is rejected", () => {
  const claims = goodClaims()
  delete claims.exp
  assert.equal(verify(sign(key, claims)).ok, false)
})

test("nbf in the future beyond skew is rejected", () => {
  assert.equal(verify(sign(key, goodClaims({ nbf: NOW + 120 }))).ok, false)
})

test("bad signature (different key, same kid) is rejected", () => {
  assert.equal(verify(sign(otherKey, goodClaims())).ok, false)
})

test("alg none is rejected", () => {
  const token = `${b64({ alg: "none", kid: "kid-1" })}.${b64(goodClaims())}.`
  assert.equal(verify(token).ok, false)
})

test("HS256 is rejected", () => {
  const head = b64({ alg: "HS256", kid: "kid-1" })
  const input = `${head}.${b64(goodClaims())}`
  const sig = crypto.createHmac("sha256", "secret").update(input).digest("base64url")
  assert.equal(verify(`${input}.${sig}`).ok, false)
})

test("unknown kid reports unknown-kid", () => {
  const result = verify(sign(makeKey("nope"), goodClaims()))
  assert.deepEqual(result, { ok: false, reason: "unknown-kid" })
})

test("malformed strings never throw", () => {
  for (const token of ["", "a.b", "garbage", "a.b.c", "a.b.c.d", "..", undefined, null, 42]) {
    const result = verify(token)
    assert.equal(result.ok, false)
    assert.equal(typeof result.reason, "string")
  }
})

test("parseJwks keeps only RSA keys with a kid", () => {
  const parsed = parseJwks({
    keys: [
      key.jwk,
      { ...otherKey.jwk, kid: undefined },
      { kty: "oct", kid: "sym", k: "AAAA" },
      { kty: "RSA", kid: "broken" },
    ],
  })
  assert.deepEqual([...parsed.keys()], ["kid-1"])
})

const listen = (handler) =>
  new Promise((resolve) => {
    const server = http.createServer(handler)
    server.listen(0, "127.0.0.1", () => resolve(server))
  })

const close = (server) => new Promise((resolve) => server.close(resolve))
const urlOf = (server) => `http://127.0.0.1:${server.address().port}`

test("HTTP: healthz, header checks, and key rotation via unknown-kid refetch", async () => {
  let served = [key.jwk]
  const jwks = await listen((req, res) => {
    res.writeHead(200, { "content-type": "application/json" })
    res.end(JSON.stringify({ keys: served }))
  })
  const verifier = createServer({
    teamDomain: TEAM,
    audiences: [AUD],
    certsUrl: `${urlOf(jwks)}/cdn-cgi/access/certs`,
    port: 0,
    refetchCooldownMs: 0,
    log: () => {},
  })
  await verifier.start()
  const base = urlOf(verifier.server)
  const call = (path, token) =>
    fetch(`${base}${path}`, { headers: token ? { "cf-access-jwt-assertion": token } : {} })
  const nowSec = Math.floor(Date.now() / 1000)
  const claims = goodClaims({ exp: nowSec + 600, nbf: nowSec - 10 })

  try {
    assert.equal((await call("/healthz")).status, 200)
    assert.equal((await call("/verify")).status, 403)

    const good = await call("/verify", sign(key, claims))
    assert.equal(good.status, 200)
    assert.equal(await good.text(), "")

    const bad = await call("/verify", sign(otherKey, claims))
    assert.equal(bad.status, 403)
    assert.equal(await bad.text(), "forbidden")

    // Rotation: JWKS now serves a new kid; the verifier has never seen it.
    const rotated = makeKey("kid-2")
    served = [rotated.jwk]
    assert.equal((await call("/verify", sign(rotated, claims))).status, 200)
  } finally {
    await verifier.stop()
    await close(jwks)
  }
})

test("HTTP: 503 when no keys could be loaded", async () => {
  const jwks = await listen((req, res) => {
    res.writeHead(500)
    res.end()
  })
  const verifier = createServer({
    teamDomain: TEAM,
    audiences: [AUD],
    certsUrl: `${urlOf(jwks)}/certs`,
    port: 0,
    log: () => {},
  })
  await verifier.start()
  try {
    const base = urlOf(verifier.server)
    assert.equal((await fetch(`${base}/healthz`)).status, 503)
    const res = await fetch(`${base}/verify`, { headers: { "cf-access-jwt-assertion": "a.b.c" } })
    assert.equal(res.status, 503)
  } finally {
    await verifier.stop()
    await close(jwks)
  }
})
