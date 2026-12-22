import { createHash, timingSafeEqual } from "node:crypto"

/** The env var that holds the outreach tool's token (LEON-557). */
export const OUTREACH_TOKEN_ENV = "CAFE_OFFER_API_TOKEN"

/** A shorter token is treated as unset, so the routes stay closed. */
export const OUTREACH_TOKEN_MIN_LENGTH = 32

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest()
}

/**
 * True when the Authorization header carries the configured outreach token
 * as a Bearer token. The token can only make and list café offer links: it is
 * not a Medusa user or API key, so it opens no /admin route. With no token
 * configured (or one under 32 characters) nothing matches.
 */
export function isOutreachTokenValid(
  authorization: string | undefined,
  configured: string | undefined,
): boolean {
  const expected = configured?.trim()
  if (!expected || expected.length < OUTREACH_TOKEN_MIN_LENGTH) return false
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authorization ?? "")
  if (!match) return false
  return timingSafeEqual(digest(match[1]), digest(expected))
}
