import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  listShippingOptionsForCartWithPricingWorkflow,
  listShippingOptionsForCartWorkflow,
} from "@medusajs/medusa/core-flows"
import { isWholesaleChannel } from "../../utils/wholesale"
import { businessCustomerIds } from "../../utils/wholesale-colleagues"
import {
  hasPaidWholesaleOrder,
  isStandingOrderCart,
  SHIPPING_KIND_ATTRIBUTE,
  wholesaleShippingKind,
} from "../../utils/wholesale-shipping"

type CartFacts = { id: string; sales_channel_id?: string | null; item_total?: unknown }

/**
 * Tells the shipping options of a wholesale cart which case the cart is: a
 * standing order run, a business's first paid order, only the sample box, or the
 * rest. Shipping option rules match on it (see wholesale-shipping-policy.ts):
 * standard shipping is hidden from the first two cases and the free option is
 * shown for them. Retail carts get no extra context, so they see what they did.
 *
 * Medusa's `setPricingContext` hook can't do this: the workflow that prices the
 * shipping method added to a cart (listShippingOptionsForCartWithPricing) has no
 * such hook, so the price in the list and the price charged would differ.
 */
async function shippingKindContext(
  { cart }: { cart: CartFacts },
  { container }: { container: MedusaContainer },
) {
  if (!cart.sales_channel_id) {
    return new StepResponse(undefined)
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [channel],
  } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
    filters: { id: cart.sales_channel_id },
  })
  if (!isWholesaleChannel(channel)) {
    return new StepResponse(undefined)
  }

  const {
    data: [stored],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "metadata", "customer_id"],
    filters: { id: cart.id },
  })
  const standingOrder = isStandingOrderCart(stored?.metadata)
  const itemTotal = Number(cart.item_total)

  // Only a cart that could be a first order needs the order history.
  let hasPaidOrder = true
  if (!standingOrder && itemTotal > 0 && stored?.customer_id) {
    hasPaidOrder = await companyHasPaidOrder(container, stored.customer_id, channel.id)
  }

  return new StepResponse({
    [SHIPPING_KIND_ATTRIBUTE]: wholesaleShippingKind({ standingOrder, itemTotal, hasPaidOrder }),
  })
}

// The store route lists options with the first workflow; adding a shipping
// method and refreshing a cart's shipping methods price them with the second.
listShippingOptionsForCartWorkflow.hooks.setShippingOptionsContext(shippingKindContext)
listShippingOptionsForCartWithPricingWorkflow.hooks.setShippingOptionsContext(shippingKindContext)

async function companyHasPaidOrder(
  container: MedusaContainer,
  customerId: string,
  channelId: string,
): Promise<boolean> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "status", "sales_channel_id", "items.product.metadata"],
    filters: { customer_id: await businessCustomerIds(container, customerId) },
  })
  return hasPaidWholesaleOrder(orders, channelId)
}
