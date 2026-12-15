const ISO_SUBDIVISION_PREFIX = /^[A-Za-z]{2}-([A-Za-z0-9]{1,3})$/
const SHORT_CODE = /^[A-Za-z]{2,3}$/

/**
 * Formats a Medusa address province/state for human-facing documents (invoices,
 * emails, order views). Strips ISO 3166-2 country prefixes (`ca-bc` -> `BC`,
 * `us-ca` -> `CA`) and uppercases 2-3 letter postal codes while leaving full
 * region names (`British Columbia`, `Ontario`) intact.
 */
export function formatSubdivisionCode(province?: string | null): string {
  const trimmed = typeof province === "string" ? province.trim() : ""
  if (!trimmed) return ""

  const prefixed = ISO_SUBDIVISION_PREFIX.exec(trimmed)
  if (prefixed) return prefixed[1].toUpperCase()

  if (SHORT_CODE.test(trimmed)) return trimmed.toUpperCase()

  return trimmed
}
