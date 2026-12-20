import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { dispatchServiceEmail } from "../../email/dispatch"
import { buildAutoParcel, type AutoParcelItem } from "../../modules/chit-chats/auto-parcel"
import { cheapestRate } from "../../modules/chit-chats/auto-label"
import { autoLabelEnabled, readChitChatsConfig } from "../../modules/chit-chats/config"
import { ORDER_FACT_FIELDS, toNumber, toOrderFacts } from "../../modules/chit-chats/order-facts"
import { createChitChatsClient } from "../../modules/chit-chats/runtime"
import type { QuoteResult } from "../../modules/chit-chats/quote"
import { CHIT_CHATS_PROVIDER_ID, type Parcel, type SelectedItem } from "../../modules/chit-chats/types"
import { buildAutoLabelFailedNotice } from "../../utils/staff-notices"
import { decideFulfillment, type FulfillmentOrder } from "../../utils/wholesale-gate"
import { buyChitChatsLabelWorkflow, type BuyChitChatsLabelInput } from "./buy-chit-chats-label"
import { quoteChitChatsShipmentWorkflow } from "./quote-chit-chats-shipment"

type Raw = Record<string, any>

export type AutoBuyInput = { order_id: string }

export type AutoBuyOutcome =
  | { status: "skipped"; reason: string }
  | { status: "bought"; fulfillment_id: string; shipment_id: string }
  | { status: "failed"; reason: string }

type Logger = { info(message: string): void; warn(message: string): void; error(message: string): void }

/** Everything the automatic purchase touches, so tests can stand in for each part. */
export type AutoBuyDeps = {
  enabled: boolean
  logger: Logger
  loadOrder(orderId: string): Promise<Raw | null>
  quote(input: { order_id: string; items: SelectedItem[]; parcel: Parcel }): Promise<QuoteResult>
  deleteQuote(shipmentId: string): Promise<void>
  buy(input: BuyChitChatsLabelInput): Promise<{ id: string }>
  alert(order: NonNullable<Parameters<typeof buildAutoLabelFailedNotice>[0]>, reason: string): Promise<void>
}

export const AUTO_ORDER_FIELDS = [
  ...ORDER_FACT_FIELDS,
  "display_id",
  "order_code.code",
  "total",
  "sales_channel.id",
  "sales_channel.metadata",
  "payment_collections.status",
  "items.variant.length",
  "items.variant.width",
  "items.variant.height",
  "items.variant.product.weight",
  "items.variant.product.length",
  "items.variant.product.width",
  "items.variant.product.height",
  "fulfillments.id",
  "fulfillments.provider_id",
  "fulfillments.canceled_at",
]

const measure = (value: unknown): number | null => {
  const number = toNumber(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

const measures = (raw: Raw | null | undefined) => ({
  weight_g: measure(raw?.weight),
  length_cm: measure(raw?.length),
  width_cm: measure(raw?.width),
  height_cm: measure(raw?.height),
})

const hasLabel = (order: Raw): boolean =>
  ((order.fulfillments ?? []) as Raw[]).some(
    (fulfillment) => fulfillment?.provider_id === CHIT_CHATS_PROVIDER_ID && !fulfillment.canceled_at,
  )

const label = (order: Raw): string => `#${order.display_id ?? order.id}`

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** The reason this order gets no automatic label, or null when it should get one. */
function skipReason(order: Raw): string | null {
  if (order.status === "canceled") return "the order is canceled"
  const country = String(order.shipping_address?.country_code ?? "").toLowerCase()
  if (country !== "us" && country !== "ca") return "it ships outside the United States and Canada"
  if (!decideFulfillment(order as FulfillmentOrder).allowed) return "it is an unpaid wholesale order"
  if (hasLabel(order)) return "it already has a Chit Chats label"
  return null
}

/** Unfulfilled, shippable lines: what is left to put in the box. */
function toLabelItems(order: Raw): { items: SelectedItem[]; parcelItems: AutoParcelItem[] } {
  const facts = toOrderFacts(order)
  const rawById = new Map(((order.items ?? []) as Raw[]).map((item) => [String(item.id), item]))
  const left = facts.items.filter((line) => line.requires_shipping && line.unfulfilled > 0)
  return {
    items: left.map((line) => ({ id: line.id, quantity: line.unfulfilled })),
    parcelItems: left.map((line) => {
      const variant = rawById.get(line.id)?.variant
      return {
        title: line.title,
        quantity: line.unfulfilled,
        variant: measures(variant),
        product: measures(variant?.product),
      }
    }),
  }
}

/**
 * Buys the cheapest Chit Chats label for a newly placed order, with the same
 * workflows the order page uses. It never throws: a skip or a failure is
 * returned, logged, and (for a failure) emailed to staff, who then use the
 * order-page panel. A quote left behind by a failed purchase is deleted.
 */
export async function autoBuyChitChatsLabel(orderId: string, deps: AutoBuyDeps): Promise<AutoBuyOutcome> {
  const { logger } = deps
  if (!deps.enabled) return { status: "skipped", reason: "automatic labels are off" }

  let order: Raw | null = null
  let quoteId: string | undefined
  try {
    order = await deps.loadOrder(orderId)
    if (!order) {
      logger.warn(`[Chit Chats] Automatic label skipped: order ${orderId} was not found`)
      return { status: "skipped", reason: "the order was not found" }
    }
    const skip = skipReason(order)
    if (skip) {
      logger.info(`[Chit Chats] Automatic label skipped for order ${label(order)}: ${skip}`)
      return { status: "skipped", reason: skip }
    }
    const { items, parcelItems } = toLabelItems(order)
    if (items.length === 0) {
      logger.info(`[Chit Chats] Automatic label skipped for order ${label(order)}: nothing is left to ship`)
      return { status: "skipped", reason: "nothing is left to ship" }
    }

    const parcel = buildAutoParcel(parcelItems)
    if (!parcel.ok) throw new MedusaError(MedusaError.Types.INVALID_DATA, parcel.error)
    const quote = await deps.quote({ order_id: orderId, items, parcel: parcel.parcel })
    quoteId = quote.shipment_id
    const rate = cheapestRate(quote.rates)
    if (!rate) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Chit Chats returned no usable rate.")
    const fulfillment = await deps.buy({
      order_id: orderId,
      shipment_id: quote.shipment_id,
      postage_type: rate.postage_type,
      expected_amount: rate.amount_cad,
      items,
    })
    logger.info(`[Chit Chats] Bought label ${quote.shipment_id} (${rate.postage_type}, ${rate.amount_cad} CAD) for order ${label(order)}`)
    return { status: "bought", fulfillment_id: fulfillment.id, shipment_id: quote.shipment_id }
  } catch (error) {
    return fail(orderId, order, quoteId, messageOf(error), deps)
  }
}

async function fail(
  orderId: string,
  order: Raw | null,
  quoteId: string | undefined,
  reason: string,
  deps: AutoBuyDeps,
): Promise<AutoBuyOutcome> {
  const { logger } = deps
  if (quoteId) {
    await deps.deleteQuote(quoteId).catch(() => undefined)
  }
  const name = order ? label(order) : orderId
  // A redelivered event can race the first run: if a label exists now, the order is done.
  const current = await deps.loadOrder(orderId).catch(() => null)
  if (current && hasLabel(current)) {
    logger.info(`[Chit Chats] Automatic label for order ${name} was already bought by another run`)
    return { status: "skipped", reason: "it already has a Chit Chats label" }
  }
  logger.error(`[Chit Chats] Automatic label failed for order ${name}: ${reason}`)
  if (order) {
    await deps.alert(
      { id: String(order.id), display_id: order.display_id, order_code: order.order_code, email: order.email },
      reason,
    ).catch((error) =>
      logger.error(`[Chit Chats] Could not email staff about order ${name}: ${messageOf(error)}`),
    )
  }
  return { status: "failed", reason }
}

function realDeps(container: MedusaContainer): AutoBuyDeps {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  return {
    enabled: autoLabelEnabled(readChitChatsConfig()),
    logger: container.resolve(ContainerRegistrationKeys.LOGGER),
    loadOrder: async (orderId) => {
      const { data } = await query.graph({
        entity: "order",
        fields: AUTO_ORDER_FIELDS,
        filters: { id: orderId },
      })
      return (data[0] as Raw | undefined) ?? null
    },
    quote: async (input) => (await quoteChitChatsShipmentWorkflow(container).run({ input })).result,
    deleteQuote: (shipmentId) => createChitChatsClient().deleteShipment(shipmentId),
    buy: async (input) => (await buyChitChatsLabelWorkflow(container).run({ input })).result,
    alert: async (order, reason) => {
      await dispatchServiceEmail(buildAutoLabelFailedNotice(order, reason), container)
    },
  }
}

export const autoBuyChitChatsLabelStep = createStep(
  "auto-buy-chit-chats-label",
  async (input: AutoBuyInput, { container }) =>
    new StepResponse(await autoBuyChitChatsLabel(input.order_id, realDeps(container))),
)

/** Buys the cheapest label for a placed order. Always completes; see autoBuyChitChatsLabel. */
export const autoBuyChitChatsLabelWorkflow = createWorkflow(
  "auto-buy-chit-chats-label",
  function (input: AutoBuyInput) {
    return new WorkflowResponse(autoBuyChitChatsLabelStep(input))
  },
)
