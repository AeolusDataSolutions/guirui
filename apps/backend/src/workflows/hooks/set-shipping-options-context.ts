import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  listShippingOptionsForCartWithPricingWorkflow,
  listShippingOptionsForCartWorkflow,
} from "@medusajs/medusa/core-flows"
import { retailShippingContext } from "../../utils/retail-free-shipping"
import { isWholesaleChannel } from "../../utils/wholesale"
import { businessCustomerIds } from "../../utils/wholesale-colleagues"
import {
  hasPaidWholesaleOrder,
  isStandingOrderCart,
  SHIPPING_KIND_ATTRIBUTE,
  WHOLESALE_COUNTRY_ATTRIBUTE,
  wholesaleShippingCountry,
  wholesaleShippingKind,
} from "../../utils/wholesale-shipping"

type CartFacts = { id: string; sales_channel_id?: string | null; item_total?: unknown }

/**
 * Feeds the shipping option rules context Medusa can't price from. A workflow
 * hook takes one handler, so both policies share this one.
 *
 * A wholesale cart is told which case it is: a standing order run, a business's
 * first paid order, only the sample box, or the rest. Standard shipping is
 * hidden from the first two cases and the free option is shown for them (see
 * wholesale-shipping-policy.ts).
 *
 * Every other cart is told when it ships free: its products come to the
 * threshold after discounts and before tax (see retail-free-shipping.ts). The
 * attribute is absent otherwise, so standard shipping, which only hides when it
 * is "true", stays.
 *
 * Medusa's `setPricingContext` hook can't do this: the workflow that prices the
 * shipping method added to a cart (listShippingOptionsForCartWithPricing) has no
 * such hook, so the price in the list and the price charged would differ. And
 * a price rule on `item_total` counts tax.
 */
async function shippingOptionsContext(
  { cart }: { cart: CartFacts },
  { container }: { container: MedusaContainer },
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const channel = cart.sales_channel_id ? await findChannel(container, cart.sales_channel_id) : null
  if (!channel || !isWholesaleChannel(channel)) {
    const {
      data: [totals],
    } = await query.graph({
      entity: "cart",
      fields: ["id", "currency_code", "item_total", "item_tax_total"],
      filters: { id: cart.id },
    })
    return new StepResponse(retailShippingContext(totals))
  }

  const {
    data: [stored],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "metadata", "customer_id", "currency_code", "shipping_address.country_code"],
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
    [WHOLESALE_COUNTRY_ATTRIBUTE]: wholesaleShippingCountry({
      countryCode: stored?.shipping_address?.country_code,
      currencyCode: stored?.currency_code,
    }),
  })
}

// The store route lists options with the first workflow; adding a shipping
// method and refreshing a cart's shipping methods price them with the second.
listShippingOptionsForCartWorkflow.hooks.setShippingOptionsContext(shippingOptionsContext)
listShippingOptionsForCartWithPricingWorkflow.hooks.setShippingOptionsContext(shippingOptionsContext)

async function findChannel(container: MedusaContainer, id: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [channel],
  } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
    filters: { id },
  })
  return channel
}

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
