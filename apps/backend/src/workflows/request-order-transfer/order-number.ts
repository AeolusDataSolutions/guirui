/**
 * Reads what a shopper typed as an order number: "9", " 9 ", "#9" or the
 * number 9. Returns null for anything that is not a positive whole number.
 */
export function parseOrderNumber(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : value
  if (typeof raw !== "string") return null

  const digits = raw.trim().replace(/^#\s*/, "")
  if (!/^\d{1,9}$/.test(digits)) return null

  const parsed = Number(digits)
  return parsed > 0 ? parsed : null
}
