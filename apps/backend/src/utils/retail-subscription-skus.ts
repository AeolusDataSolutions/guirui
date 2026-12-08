export const retailSubscriptionSkus: ReadonlySet<string> = new Set([
  "GR-CM-R30",
  "GR-HJ-R30",
  "GR-CM-S12",
  "GR-HJ-S12",
  "GR-CM-T30",
  "GR-HJ-T30",
])

/** Starter tins enroll against the existing offer on their matching refill. */
export const starterRefillSkus: Readonly<Record<string, string>> = {
  "GR-CM-T30": "GR-CM-R30",
  "GR-HJ-T30": "GR-HJ-R30",
}
