const ZERO_DECIMAL = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga",
  "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf",
])
const THREE_DECIMAL = new Set(["bhd", "jod", "kwd", "omr", "tnd"])

/**
 * Converts a Medusa major-unit amount (112.5) to the smallest currency unit
 * Stripe Elements expects (11250). Invalid or negative amounts give 0.
 */
export const toStripeMinorUnits = (
  amount: number | null | undefined,
  currencyCode: string | null | undefined
): number => {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    return 0
  }
  const currency = (currencyCode ?? "").trim().toLowerCase()
  if (ZERO_DECIMAL.has(currency)) {
    return Math.round(amount)
  }
  if (THREE_DECIMAL.has(currency)) {
    // Stripe wants three-decimal amounts divisible by 10.
    return Math.round(amount * 100) * 10
  }
  return Math.round((amount + Number.EPSILON) * 100)
}
