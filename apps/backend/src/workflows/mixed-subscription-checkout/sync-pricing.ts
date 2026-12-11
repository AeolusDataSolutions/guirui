import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"
import { isSubscriptionItem, readFrequency, type SubscriptionLineItem } from "./plan"
import { resolveProductSubscriptionConfig } from "./reorder"

const SUBSCRIPTION_DISCOUNT = "subscription_discount"

type PricingCart = {
  id: string
  completed_at?: string | null
  items?: Array<
    SubscriptionLineItem & {
      original_total?: number | null
      total?: number | null
      unit_price?: number | null
      adjustments?: Array<{
        id: string
        code?: string | null
        amount?: number | string | null
        is_tax_inclusive?: boolean | null
        provider_id?: string | null
      }> | null
    }
  > | null
}

const round = (value: number) => Math.round(value * 100) / 100

/**
 * The add-on's sync sets each subscription line's adjustment with
 * setLineItemAdjustments, which replaces every adjustment on the cart. With
 * two subscription lines the second call deletes the first line's discount.
 * This step recomputes every subscription line and writes the complete set in
 * one call, preserving one-time line adjustments.
 */
export const syncMixedSubscriptionPricingStep = createStep(
  "sync-mixed-subscription-pricing",
  async (input: { cart_id: string }, { container }) => {
    const cart = await loadCart(container, input.cart_id)
    if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Cart '${input.cart_id}' was not found`)
    if (cart.completed_at) {
      return new StepResponse({ adjustments_changed: false, has_subscription_items: true, already_completed: true })
    }

    const items = cart.items ?? []
    const subscriptionItems = items.filter(isSubscriptionItem)
    if (!subscriptionItems.length) {
      return new StepResponse({ adjustments_changed: false, has_subscription_items: false })
    }

    const desired = await Promise.all(subscriptionItems.map((item) => subscriptionAdjustment(container, item)))
    const adjustments = collectAdjustments(items, desired)
    const changed = hasChanged(items, desired)
    if (changed) {
      const cartModule = container.resolve(Modules.CART) as { setLineItemAdjustments(cartId: string, adjustments: unknown[]): Promise<unknown> }
      await cartModule.setLineItemAdjustments(cart.id, adjustments)
    }
    return new StepResponse({ adjustments_changed: changed, has_subscription_items: true })
  }
)

async function loadCart(container: MedusaContainer, cartId: string): Promise<PricingCart | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "completed_at",
      "items.id",
      "items.quantity",
      "items.unit_price",
      "items.original_total",
      "items.total",
      "items.metadata",
      "items.variant.id",
      "items.variant.sku",
      "items.variant.product.id",
      "items.adjustments.id",
      "items.adjustments.code",
      "items.adjustments.amount",
      "items.adjustments.is_tax_inclusive",
      "items.adjustments.provider_id",
    ],
    filters: { id: [cartId] },
  })
  return data[0] as PricingCart | undefined
}

async function subscriptionAdjustment(
  container: MedusaContainer,
  item: SubscriptionLineItem & { original_total?: number | null; total?: number | null; unit_price?: number | null }
): Promise<{ amount: number; is_tax_inclusive: true; description: string; provider_id: string } | null> {
  const variantId = item.variant?.id
  const productId = item.variant?.product?.id
  const quantity = Math.max(1, Number(item.quantity ?? 1))
  const gross = Number(item.original_total ?? item.total ?? (item.unit_price != null ? item.unit_price * quantity : 0))
  if (!variantId || !productId || !Number.isFinite(gross) || gross <= 0) return null

  const config = await resolveProductSubscriptionConfig(container, { product_id: productId, variant_id: variantId, allow_starter: true }).catch(() => null)
  if (!config?.is_enabled) return null

  const frequency = safeFrequency(item)
  if (!frequency) return null
  const discount = config.discount_per_frequency.find((entry) => entry.interval === frequency.interval && entry.value === frequency.value)
  if (!discount) return null
  const amount = discount.discount_type === "percentage" ? round((gross * discount.discount_value) / 100) : round(Math.min(discount.discount_value, gross))
  if (!Number.isFinite(amount) || amount <= 0) return null
  return { amount, is_tax_inclusive: true, description: "Subscription discount", provider_id: SUBSCRIPTION_DISCOUNT }
}

function safeFrequency(item: SubscriptionLineItem) {
  try {
    return readFrequency(item.metadata)
  } catch {
    return null
  }
}

function collectAdjustments(
  items: NonNullable<PricingCart["items"]>,
  desired: Array<{ amount: number; is_tax_inclusive: true; description: string; provider_id: string } | null>
) {
  const subscriptionIndex = items
    .map((item, index) => ({ item, index }))
    .filter((entry) => isSubscriptionItem(entry.item))
    .map((entry) => entry.index)
  const desiredByIndex = new Map(subscriptionIndex.map((itemIndex, position) => [itemIndex, desired[position]]))

  return items.flatMap((item, index) => {
    const preserved = (item.adjustments ?? [])
      .filter((adjustment) => adjustment.provider_id !== SUBSCRIPTION_DISCOUNT && adjustment.code !== SUBSCRIPTION_DISCOUNT)
      .map((adjustment) => ({ id: adjustment.id, item_id: item.id }))
    const subscription = desiredByIndex.get(index)
    return subscription ? [...preserved, { item_id: item.id, ...subscription }] : preserved
  })
}

function hasChanged(
  items: NonNullable<PricingCart["items"]>,
  desired: Array<{ amount: number } | null>
) {
  const subscriptionItems = items.filter(isSubscriptionItem)
  return subscriptionItems.some((item, position) => {
    const current = (item.adjustments ?? []).find(
      (adjustment) => adjustment.provider_id === SUBSCRIPTION_DISCOUNT || adjustment.code === SUBSCRIPTION_DISCOUNT
    )
    const next = desired[position]
    if (!next) return !!current
    return !current || Number(current.amount) !== next.amount || current.is_tax_inclusive !== true
  })
}
