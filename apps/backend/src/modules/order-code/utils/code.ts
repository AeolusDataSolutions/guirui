import { randomInt } from "crypto"

/** Crockford base32 without the ambiguous letters I, L, O and U. */
export const ORDER_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
export const ORDER_CODE_PREFIX = "GR-"
export const ORDER_CODE_LENGTH = 6

export type RandomIndex = (max: number) => number

/** A new public order code such as GR-7K3M9Q. */
export function generateOrderCode(randomIndex: RandomIndex = (max) => randomInt(max)): string {
  let body = ""
  for (let i = 0; i < ORDER_CODE_LENGTH; i++) {
    body += ORDER_CODE_ALPHABET[randomIndex(ORDER_CODE_ALPHABET.length)]
  }
  return `${ORDER_CODE_PREFIX}${body}`
}

/**
 * Reads what a shopper typed as an order code: any case, surrounding spaces,
 * an optional "#", an optional "GR" or "GR-" prefix, and Crockford look-alikes
 * (O as 0, I and L as 1). Returns the canonical "GR-XXXXXX" or null.
 */
export function parseOrderCode(value: unknown): string | null {
  if (typeof value !== "string") return null

  let text = value.trim().toUpperCase()
  text = text.replace(/^#\s*/, "")
  text = text.replace(/^GR\s*-?\s*/, "")
  text = text.replace(/O/g, "0").replace(/[IL]/g, "1")

  if (text.length !== ORDER_CODE_LENGTH) return null
  for (const char of text) {
    if (!ORDER_CODE_ALPHABET.includes(char)) return null
  }
  return `${ORDER_CODE_PREFIX}${text}`
}
