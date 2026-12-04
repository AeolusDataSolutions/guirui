import { createHash } from "node:crypto"
import { MedusaError } from "@medusajs/framework/utils"

const SIGNUP_COOLDOWN_MS = 60_000
const MAX_RECENT_SIGNUPS = 10_000
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const unavailable = () =>
  new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Newsletter signup is temporarily unavailable. Please try again.")

type Settings = {
  LISTMONK_URL?: string
  LISTMONK_NEWSLETTER_LIST_UUID?: string
}

export function createNewsletterSignup(
  settings: Settings,
  request: typeof fetch = fetch,
  now = Date.now
) {
  type SignupResult = { retryAfter?: number }
  const recent = new Map<string, { expiresAt: number; pending?: Promise<SignupResult> }>()

  return async function signup(email: string): Promise<SignupResult> {
    const list = settings.LISTMONK_NEWSLETTER_LIST_UUID?.trim() || ""
    let endpoint: URL
    try {
      endpoint = new URL("/api/public/subscription", settings.LISTMONK_URL?.trim())
      if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.username || endpoint.password || !UUID.test(list)) {
        throw unavailable()
      }
    } catch {
      throw unavailable()
    }

    const normalized = email.trim().toLowerCase()
    const key = createHash("sha256").update(normalized).digest("hex")
    const currentTime = now()
    const existing = recent.get(key)
    if (existing?.pending) return existing.pending
    if (existing && existing.expiresAt > currentTime) {
      return { retryAfter: Math.ceil((existing.expiresAt - currentTime) / 1000) }
    }
    if (recent.size >= MAX_RECENT_SIGNUPS) {
      for (const [id, item] of recent) {
        if (!item.pending && item.expiresAt <= currentTime) recent.delete(id)
      }
      if (recent.size >= MAX_RECENT_SIGNUPS && !existing) throw unavailable()
    }

    const result = Promise.resolve().then(async () => {
      try {
        const response = await request(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: normalized, list_uuids: [list] }),
          redirect: "error",
          signal: AbortSignal.timeout(8_000),
        })
        if (!response.ok) throw unavailable()
        const body = (await response.json()) as { data?: unknown }
        const data = body.data
        if (data !== true && !(data && typeof data === "object" && "has_optin" in data && typeof data.has_optin === "boolean")) {
          throw unavailable()
        }
        recent.set(key, { expiresAt: now() + SIGNUP_COOLDOWN_MS })
        return {}
      } catch {
        recent.delete(key)
        throw unavailable()
      }
    })
    recent.set(key, { expiresAt: 0, pending: result })
    return result
  }
}

export const subscribeNewsletterAddress = createNewsletterSignup(process.env)
