import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import { syncSubscriptionCartPricingWorkflow } from "@reorderjs/reorder/workflows/sync-subscription-cart-pricing"

/**
 * The subscription discount is a line-item adjustment with an absolute amount,
 * computed once from the line's gross total. Region changes, admin edits and
 * price-list updates reprice the variant but leave that amount untouched, so
 * the cart keeps discounting the old figure — in the old currency's scale after
 * a US/CA switch.
 *
 * Re-run the plugin's pricing sync whenever the cart's region or currency
 * changes. The workflow recomputes the amount from the current gross and is a
 * no-op when the adjustment already matches.
 */

type CartPricingCart = {
  id: string
  region_id?: string | null
  currency_code?: string | null
  completed_at?: string | null
  metadata?: Record<string, unknown> | null
  items?: Array<{
    metadata?: Record<string, unknown> | null
    adjustments?: Array<{ provider_id?: string | null }> | null
  }> | null
}

/** Records the region/currency the adjustment was last reconciled against. */
const PRICING_KEY = "subscription_pricing_key"

function isSubscriptionItem(metadata?: Record<string, unknown> | null) {
  return metadata?.is_subscription === true || metadata?.is_subscription === "true"
}

export default async function subscriptionCartPricingHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const cartModule = container.resolve(Modules.CART)

  const {
    data: [cart],
  } = (await query.graph({
    entity: "cart",
    fields: [
      "id",
      "region_id",
      "currency_code",
      "completed_at",
      "metadata",
      "items.metadata",
      "items.adjustments.provider_id",
    ],
    filters: { id: data.id },
  })) as { data: CartPricingCart[] }

  if (!cart || cart.completed_at) {
    return
  }

  // Renewal template carts are long-lived sources for the renewal engine, not
  // shopper carts. Never reprice them from a cart event.
  if (cart.metadata?.renewal_template) {
    return
  }

  const items = cart.items ?? []
  const hasSubscriptionItem = items.some((item) =>
    isSubscriptionItem(item.metadata)
  )
  // Only reconcile carts that already carry the discount. A cart that was
  // never priced has nothing stale to correct, and the storefront sync owns
  // the first calculation.
  const hasSubscriptionDiscount = items.some((item) =>
    (item.adjustments ?? []).some(
      (adjustment) => adjustment?.provider_id === "subscription_discount"
    )
  )

  if (!hasSubscriptionItem || !hasSubscriptionDiscount) {
    return
  }

  const pricingKey = `${cart.region_id ?? ""}:${cart.currency_code ?? ""}`
  if (cart.metadata?.[PRICING_KEY] === pricingKey) {
    return
  }

  // Claim before syncing: writing the adjustment emits cart.updated again, and
  // this marker keeps the subscriber from re-entering its own write.
  const claim = async (value: string | null) => {
    await cartModule.updateCarts([
      {
        id: cart.id,
        metadata: { ...(cart.metadata ?? {}), [PRICING_KEY]: value },
      },
    ])
  }

  await claim(pricingKey)

  try {
    await syncSubscriptionCartPricingWorkflow(container).run({
      input: { cart_id: cart.id },
    })
  } catch (error) {
    logger.warn(
      `subscription-cart-pricing: could not reprice cart ${cart.id}: ${
        error instanceof Error ? error.message : String(error)
      }`
    )
    // Release the claim so a later update can retry.
    await claim(null).catch(() => undefined)
  }
}

export const config: SubscriberConfig = {
  event: "cart.updated",
}
