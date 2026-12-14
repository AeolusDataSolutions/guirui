import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils"
import { startedEligible, type Subscription } from "./notices"

const SUBSCRIPTION_FIELDS = [
  "id",
  "reference",
  "status",
  "customer_id",
  "variant_id",
  "created_at",
  "started_at",
  "next_renewal_at",
  "cancel_effective_at",
  "cancelled_at",
  "paused_at",
  "skip_next_cycle",
  "is_trial",
  "trial_ends_at",
  "frequency_value",
  "frequency_interval",
  "product_snapshot",
  "customer_snapshot",
  "shipping_address",
  "pricing_snapshot",
  "metadata",
]

const ORDER_LINK_FIELDS = ["subscription_id", "order_id"]

type Graph = {
  graph(input: Record<string, unknown>): Promise<{ data: unknown[] }>
}

export type StartedGroup = { orderId: string | null; members: Subscription[] }

const readString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null

/** The order that started a subscription. Renewal orders are linked later, so prefer the recorded source. */
async function resolveStartOrderId(query: Graph, subscription: Subscription): Promise<string | null> {
  const recorded = readString(subscription.metadata?.source_order_id)
  if (recorded) return recorded
  const { data: links } = await query.graph({
    entity: "subscription_order",
    fields: ORDER_LINK_FIELDS,
    filters: { subscription_id: subscription.id },
  })
  const orderIds = Array.from(new Set((links as { order_id?: string }[]).map((link) => readString(link.order_id)).filter((id): id is string => !!id)))
  if (!orderIds.length) return null
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "created_at"],
    filters: { id: orderIds },
  })
  return (orders as { id: string; created_at?: string | Date }[])
    .slice()
    .sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime())[0]?.id ?? null
}

async function linkedSubscriptionIds(query: Graph, orderId: string): Promise<string[]> {
  const { data } = await query.graph({
    entity: "subscription_order",
    fields: ORDER_LINK_FIELDS,
    filters: { order_id: orderId },
  })
  const ids = (data as { subscription_id?: string }[]).map((link) => readString(link.subscription_id))
  return Array.from(new Set(ids.filter((id): id is string => !!id)))
}

const byStart = (a: Subscription, b: Subscription) =>
  new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime() ||
  String(a.reference ?? a.id).localeCompare(String(b.reference ?? b.id))

const roundCurrency = (value: number) => Math.round(value * 100) / 100

/**
 * What a renewal charges before shipping and tax: the renewal variant's
 * catalog price less the subscription's own discount, the same maths the
 * renewal step applies. Never the first order's line, which for a starter
 * subscription is the tin.
 */
export function renewalPrice(
  catalogPrice: number | null | undefined,
  pricing: { discount_type?: string | null; discount_value?: number | string | null } | null | undefined
): number | null {
  if (typeof catalogPrice !== "number" || !Number.isFinite(catalogPrice)) return null
  const value = Number(pricing?.discount_value ?? 0)
  if (!pricing?.discount_type || !(value > 0)) return roundCurrency(catalogPrice)
  const discount =
    pricing.discount_type === "percentage"
      ? roundCurrency((catalogPrice * value) / 100)
      : Math.min(value, catalogPrice)
  return roundCurrency(catalogPrice - discount)
}

async function withRenewalPrices(query: Graph, orderId: string, members: Subscription[]): Promise<Subscription[]> {
  const { data } = await query.graph({ entity: "order", fields: ["id", "currency_code", "region_id"], filters: { id: [orderId] } })
  const order = data[0] as { currency_code?: string | null; region_id?: string | null } | undefined
  const currency = readString(order?.currency_code)
  const variantIds = members.map((member) => readString(member.variant_id)).filter((id): id is string => !!id)
  if (!currency || !variantIds.length) return members
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "calculated_price.calculated_amount"],
    filters: { id: Array.from(new Set(variantIds)) },
    context: { calculated_price: QueryContext({ currency_code: currency, region_id: order?.region_id ?? undefined }) },
  })
  const prices = new Map(
    (variants as { id: string; calculated_price?: { calculated_amount?: number | null } | null }[])
      .map((variant) => [variant.id, variant.calculated_price?.calculated_amount])
  )
  return members.map((member) => ({
    ...member,
    renewal_price: renewalPrice(prices.get(member.variant_id ?? ""), member.pricing_snapshot),
    currency_code: currency,
  }))
}

/**
 * Every subscription started by the same order, with the price each
 * renewal will charge so the combined email can show it.
 */
export async function loadStartedGroup(container: MedusaContainer, subscription: Subscription): Promise<StartedGroup> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Graph
  const orderId = await resolveStartOrderId(query, subscription)
  if (!orderId) return { orderId: null, members: [subscription] }
  const ids = await linkedSubscriptionIds(query, orderId)
  const { data } = await query.graph({
    entity: "subscription",
    fields: SUBSCRIPTION_FIELDS,
    filters: { id: ids.length ? ids : [subscription.id] },
  })
  const members = (data as Subscription[]).filter(startedEligible).sort(byStart)
  if (!members.some((member) => member.id === subscription.id)) {
    return { orderId, members: [subscription] }
  }
  return { orderId, members: await withRenewalPrices(query, orderId, members) }
}
