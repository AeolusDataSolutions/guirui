import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The order placed from a cart, if any. Call it while the cart is locked. */
export async function orderIdForCart(
  container: MedusaContainer,
  cartId: string,
): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: cartId },
  })
  const ids = links.flatMap((link) => (link?.order_id ? [link.order_id as string] : []))
  if (!ids.length) {
    return null
  }
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id"],
    filters: { id: ids },
  })
  return orders[0]?.id ?? null
}
