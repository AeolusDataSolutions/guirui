import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isCartAccessibleForChannels } from "../../utils/cart-channel-guard"

/**
 * Isolates `/store/carts/:id` requests to the sales channel(s) linked to the
 * caller's publishable API key so a wholesale key cannot read or mutate a
 * retail cart and vice versa.
 */
export const guardCartSalesChannel = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const cartId = req.params?.id
  const allowedChannels =
    (req as MedusaStoreRequest).publishable_key_context?.sales_channel_ids ?? []

  if (!cartId || !allowedChannels.length) {
    return next()
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "sales_channel_id"],
    filters: { id: cartId },
  })

  if (cart && !isCartAccessibleForChannels(cart.sales_channel_id, allowedChannels)) {
    res.status(404).json({ type: "not_found", message: "Cart not found." })
    return
  }

  next()
}
