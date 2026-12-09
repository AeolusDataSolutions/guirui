export const CROSS_CHANNEL_PRODUCT_MESSAGE =
  "This product is not available in this store."

export type ChannelVariant = {
  id: string
  product?: {
    sales_channels?: ({ id?: string | null } | null)[] | null
  } | null
}

/**
 * Checks whether a cart's sales channel belongs to the caller's publishable key
 * channels. When either side is missing (e.g. legacy or unlinked requests), it
 * permits access rather than breaking non-channel flows.
 */
export const isCartAccessibleForChannels = (
  cartSalesChannelId: string | null | undefined,
  allowedChannelIds: readonly string[],
): boolean => {
  if (!cartSalesChannelId || allowedChannelIds.length === 0) {
    return true
  }
  return allowedChannelIds.includes(cartSalesChannelId)
}

/**
 * Returns variant IDs whose parent product does not belong to the cart's
 * sales channel (and flags unlinked products on wholesale carts).
 */
export const findCrossChannelVariantIds = ({
  cartSalesChannelId,
  isWholesaleCart,
  variants,
}: {
  cartSalesChannelId: string | null | undefined
  isWholesaleCart: boolean
  variants: readonly ChannelVariant[]
}): string[] => {
  if (!cartSalesChannelId) {
    return []
  }

  const invalid: string[] = []
  for (const variant of variants) {
    const channelIds = (variant.product?.sales_channels ?? [])
      .map((channel) => channel?.id)
      .filter((id): id is string => Boolean(id))

    const mismatch =
      (channelIds.length > 0 && !channelIds.includes(cartSalesChannelId)) ||
      (isWholesaleCart && channelIds.length === 0)

    if (mismatch) {
      invalid.push(variant.id)
    }
  }

  return invalid
}
