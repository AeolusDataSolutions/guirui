import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  CROSS_CHANNEL_PRODUCT_MESSAGE,
  findCrossChannelVariantIds,
  type ChannelVariant,
} from "../../utils/cart-channel-guard"
import { isWholesaleChannel } from "../../utils/wholesale"

/**
 * Ensures every variant added to or present in a cart belongs to that cart's
 * sales channel, preventing retail SKUs in wholesale carts and vice versa.
 */
export async function assertCartChannelProducts(
  container: MedusaContainer,
  cartId: string,
  variantIds: readonly (string | null | undefined)[],
): Promise<void> {
  const uniqueVariantIds = Array.from(
    new Set(variantIds.filter((id): id is string => Boolean(id))),
  )
  if (!uniqueVariantIds.length) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "sales_channel_id", "sales_channel.metadata"],
    filters: { id: cartId },
  })

  if (!cart?.sales_channel_id) {
    return
  }

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.id", "product.sales_channels.id"],
    filters: { id: uniqueVariantIds },
  })

  const invalid = findCrossChannelVariantIds({
    cartSalesChannelId: cart.sales_channel_id,
    isWholesaleCart: isWholesaleChannel(cart.sales_channel),
    variants: (variants ?? []) as ChannelVariant[],
  })

  if (invalid.length > 0) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      CROSS_CHANNEL_PRODUCT_MESSAGE,
    )
  }
}
