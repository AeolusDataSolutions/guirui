export const SAMPLE_KIND = "sample"

export const MAX_PER_BUSINESS = 1

export const SAMPLE_MESSAGES = {
  quantity: "The free sample box is limited to one per business.",
  alreadyOrdered: "Your business has already ordered its free sample box.",
} as const

type WithMetadata = { metadata?: Record<string, unknown> | null } | null | undefined

export const isSampleProduct = (product: WithMetadata): boolean =>
  product?.metadata?.kind === SAMPLE_KIND

export type SampleLine = { variant_id: string; quantity: number }

/**
 * Why a cart's samples can't be ordered, or null if they can. Lines are the
 * samples the cart would hold; `orderedVariantIds` are the samples the business
 * already has on orders that weren't canceled.
 */
export const sampleProblem = (
  lines: readonly SampleLine[],
  orderedVariantIds: ReadonlySet<string>,
): string | null => {
  const total = lines.reduce((sum, { quantity }) => sum + Number(quantity), 0)
  if (total > MAX_PER_BUSINESS) {
    return SAMPLE_MESSAGES.quantity
  }

  return lines.some(({ variant_id }) => orderedVariantIds.has(variant_id))
    ? SAMPLE_MESSAGES.alreadyOrdered
    : null
}
