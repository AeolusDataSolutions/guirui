import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow, createCartWorkflow } from "@medusajs/medusa/core-flows"
import type { CompletedOrder, MixedCheckoutCart, OrderSubscriptionLine } from "./build-record-input"
import { buildMixedSubscriptionRecordInput } from "./build-record-input"
import {
  buildRenewalTemplateCartInput,
  buildSubscriptionReference,
  fallbackSubscriptionBase,
  isSubscriptionItem,
  planSubscriptionCreation,
  subscriptionBaseFromOrderCode,
  type ExistingSubscription,
} from "./plan"
import { ensureNextRenewalCycleWorkflow, normalizeActivityLogEvent, persistSubscriptionLogEvent, resolveRecurringVariant } from "./reorder"

const SUBSCRIPTION_MODULE = "subscription"
function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

type SubscriptionRecord = {
  id: string
  reference: string
  customer_id: string
  cart_id?: string | null
  status?: string
  started_at?: string | Date | null
  next_renewal_at?: string | Date | null
  frequency_interval?: string
  frequency_value?: number
  is_trial?: boolean
  trial_ends_at?: string | Date | null
  customer_snapshot?: { full_name?: string | null } | null
  product_snapshot?: { product_title?: string | null; variant_title?: string | null } | null
  metadata?: Record<string, unknown> | null
}

export const createMixedSubscriptionsStep = createStep(
  "create-mixed-subscriptions",
  async (input: { cart_id: string; order_id: string }, { container }) => {
    const order = await loadCompletedOrder(container, input.order_id)
    if (!order) invalid(`Completed order '${input.order_id}' was not found`)
    const cart = await loadCheckoutCart(container, input.cart_id)
    if (!cart) invalid(`Cart '${input.cart_id}' was not found`)
    if (!order.customer_id) invalid("Mixed subscription checkout requires an order linked to a customer")

    const lines = (order.items ?? []).filter(isSubscriptionItem) as unknown as OrderSubscriptionLine[]
    if (!lines.length) invalid("Completed order has no subscription lines")

    const existing = await listOrderSubscriptions(container, order.customer_id)
    const planned = planSubscriptionCreation(lines as never, existing as ExistingSubscription[], order.id)
    const base = await resolveSubscriptionBase(container, order)
    const subscriptions: SubscriptionRecord[] = []

    for (const entry of planned) {
      const subscription = entry.existing
        ? await retrieveSubscription(container, entry.existing.id)
        : await createSubscription(container, { cart, order, item: entry.item as OrderSubscriptionLine, ordinal: entry.ordinal, base })
      await ensureLinks(container, { subscription, order })
      await ensureRenewalCycle(container, subscription.id)
      await writeCreatedLog(container, { subscription, order })
      subscriptions.push(subscription)
    }

    return new StepResponse({ order, subscriptions })
  }
)

async function loadCompletedOrder(container: MedusaContainer, orderId: string): Promise<(CompletedOrder & { items?: OrderSubscriptionLine[] }) | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "created_at",
      "customer_id",
      "email",
      "region_id",
      "currency_code",
      "sales_channel_id",
      "shipping_address.*",
      "billing_address.*",
      "items.id",
      "items.quantity",
      "items.detail.quantity",
      "items.metadata",
      "items.variant_id",
      "items.variant.id",
      "items.variant.sku",
      "items.variant.title",
      "items.variant.product.id",
      "items.variant.product.title",
    ],
    filters: { id: [orderId] },
  })
  return data[0] as (CompletedOrder & { items?: OrderSubscriptionLine[] }) | undefined
}

async function loadCheckoutCart(container: MedusaContainer, cartId: string): Promise<MixedCheckoutCart | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "customer_id",
      "email",
      "region_id",
      "currency_code",
      "sales_channel_id",
      "shipping_address.*",
      "billing_address.*",
      "customer.id",
      "customer.email",
      "customer.first_name",
      "customer.last_name",
      "customer.account_holders.*",
      "payment_collection.id",
      "payment_collection.payment_sessions.*",
    ],
    filters: { id: [cartId] },
  })
  return data[0] as MixedCheckoutCart | undefined
}

async function listOrderSubscriptions(container: MedusaContainer, customerId: string): Promise<SubscriptionRecord[]> {
  const service = container.resolve(SUBSCRIPTION_MODULE) as { listSubscriptions(filters: Record<string, unknown>): Promise<SubscriptionRecord[]> }
  return service.listSubscriptions({ customer_id: customerId })
}

async function retrieveSubscription(container: MedusaContainer, subscriptionId: string): Promise<SubscriptionRecord> {
  const service = container.resolve(SUBSCRIPTION_MODULE) as { retrieveSubscription(id: string): Promise<SubscriptionRecord> }
  return service.retrieveSubscription(subscriptionId)
}

async function createSubscription(
  container: MedusaContainer,
  input: { cart: MixedCheckoutCart; order: CompletedOrder; item: OrderSubscriptionLine; ordinal: number; base: string }
): Promise<SubscriptionRecord> {
  const renewalVariantId = await resolveRenewalVariantId(container, input.item)
  const template = buildRenewalTemplateCartInput({
    order: input.order,
    lineItemId: input.item.id,
    lineMetadata: input.item.metadata,
    renewalVariantId,
  })
  // Validate the payment context and snapshot before creating a cart, so a
  // refused line does not leave a template cart behind.
  const record = await buildMixedSubscriptionRecordInput(container, {
    cart: input.cart,
    order: input.order,
    item: input.item,
    templateCartId: "",
  })
  const templateCartId = await createRenewalTemplateCart(container, template.cart, template.item)
  const reference = buildSubscriptionReference(input.base, input.ordinal)
  return insertSubscription(container, { ...record, cart_id: templateCartId, reference })
}

async function resolveRenewalVariantId(container: MedusaContainer, item: OrderSubscriptionLine): Promise<string> {
  const productId = item.variant?.product?.id
  const variantId = item.variant_id ?? item.variant?.id
  if (!productId || !variantId) invalid("Subscription line item must resolve to a product variant")
  const recurring = await resolveRecurringVariant(container, { product_id: productId, variant_id: variantId })
  return recurring.variant.id
}

async function createRenewalTemplateCart(
  container: MedusaContainer,
  cartInput: ReturnType<typeof buildRenewalTemplateCartInput>["cart"],
  itemInput: ReturnType<typeof buildRenewalTemplateCartInput>["item"]
): Promise<string> {
  const { result: cart } = await createCartWorkflow(container).run({ input: cartInput as never })
  await addToCartWorkflow(container).run({ input: { cart_id: cart.id, items: [itemInput as never] } })
  return cart.id
}

async function insertSubscription(container: MedusaContainer, input: Record<string, unknown> & { reference: string; order_id: string; source_line_item_id: string }): Promise<SubscriptionRecord> {
  const service = container.resolve(SUBSCRIPTION_MODULE) as { createSubscriptions(data: Record<string, unknown>): Promise<SubscriptionRecord> }
  return service.createSubscriptions({
    reference: input.reference,
    status: "active",
    customer_id: input.customer_id,
    cart_id: input.cart_id,
    product_id: (input.product_snapshot as { product_id: string }).product_id,
    variant_id: (input.product_snapshot as { variant_id: string }).variant_id,
    frequency_interval: input.frequency_interval,
    frequency_value: input.frequency_value,
    started_at: new Date(input.started_at as string),
    next_renewal_at: input.next_renewal_at ? new Date(input.next_renewal_at as string) : null,
    last_renewal_at: null,
    paused_at: null,
    cancelled_at: null,
    cancel_effective_at: null,
    skip_next_cycle: false,
    is_trial: input.is_trial,
    trial_ends_at: input.trial_ends_at ? new Date(input.trial_ends_at as string) : null,
    customer_snapshot: input.customer_snapshot,
    product_snapshot: input.product_snapshot,
    pricing_snapshot: input.pricing_snapshot,
    shipping_address: input.shipping_address,
    payment_context: input.payment_context,
    pending_update_data: null,
    metadata: {
      source: "store_cart_subscribe",
      source_order_id: input.order_id,
      source_line_item_id: input.source_line_item_id,
    },
  })
}

async function resolveSubscriptionBase(container: MedusaContainer, order: CompletedOrder): Promise<string> {
  const fallback = fallbackSubscriptionBase(order.display_id, order.id)
  try {
    const engine = container.resolve(Modules.WORKFLOW_ENGINE) as { run(name: string, options: unknown): Promise<{ result?: { code?: unknown } }> }
    const { result } = await engine.run("ensure-order-code", { input: { order_id: order.id }, throwOnError: true })
    return subscriptionBaseFromOrderCode(result?.code) ?? fallback
  } catch {
    return fallback
  }
}

async function ensureLinks(container: MedusaContainer, input: { subscription: SubscriptionRecord; order: CompletedOrder }) {
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const subscriptionId = input.subscription.id
  const customerId = input.subscription.customer_id
  const cartId = input.subscription.cart_id
  const links = [
    { [SUBSCRIPTION_MODULE]: { subscription_id: subscriptionId }, [Modules.CUSTOMER]: { customer_id: customerId } },
    ...(cartId ? [{ [SUBSCRIPTION_MODULE]: { subscription_id: subscriptionId }, [Modules.CART]: { cart_id: cartId } }] : []),
    { [SUBSCRIPTION_MODULE]: { subscription_id: subscriptionId }, [Modules.ORDER]: { order_id: input.order.id } },
  ]
  for (const entry of links) {
    try {
      await link.create(entry as never)
    } catch (error) {
      if (!isDuplicateLinkError(error)) throw error
    }
  }
}

async function ensureRenewalCycle(container: MedusaContainer, subscriptionId: string) {
  await ensureNextRenewalCycleWorkflow(container).run({
    input: { subscription_id: subscriptionId },
    throwOnError: true,
  })
}

async function writeCreatedLog(container: MedusaContainer, input: { subscription: SubscriptionRecord; order: CompletedOrder }) {
  const { subscription, order } = input
  const event = normalizeActivityLogEvent({
    subscription_id: subscription.id,
    customer_id: subscription.customer_id,
    event_type: "subscription.created",
    actor_type: "customer",
    actor_id: subscription.customer_id,
    display: {
      subscription_reference: subscription.reference,
      customer_name: subscription.customer_snapshot?.full_name ?? null,
      product_title: subscription.product_snapshot?.product_title ?? null,
      variant_title: subscription.product_snapshot?.variant_title ?? null,
    },
    previous_state: null,
    new_state: {
      status: subscription.status ?? "active",
      started_at: subscription.started_at ?? null,
      next_renewal_at: subscription.next_renewal_at ?? null,
      frequency_interval: subscription.frequency_interval ?? null,
      frequency_value: subscription.frequency_value ?? null,
      is_trial: subscription.is_trial ?? false,
      trial_ends_at: subscription.trial_ends_at ?? null,
    },
    metadata: { order_id: order.id, source: "store", trigger_type: "checkout" },
    dedupe: { scope: "order", target_id: order.id, qualifier: subscription.id },
  })
  await persistSubscriptionLogEvent(container, event)
}

function isDuplicateLinkError(error: unknown) {
  const candidate = error as { code?: string; message?: string } | null
  return candidate?.code === "23505" || /duplicate key|unique constraint|already exists|cannot create multiple links between/i.test(candidate?.message ?? "")
}
