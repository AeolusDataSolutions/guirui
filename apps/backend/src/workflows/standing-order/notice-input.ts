import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { chargeOn, todayIn } from "../../utils/standing-order/dates"
import type { StandingOrderEventData } from "../../utils/standing-order/event-names"
import type { NoticeInput, NoticeItem } from "../../utils/standing-order/events"
import { checkRunItems } from "../../utils/standing-order/run-items"
import type { RunCartLine } from "../../utils/standing-order/run-cart"

type Titles = Map<string, { product?: string | null; variant?: string | null }>

async function titlesOf(container: MedusaContainer, variantIds: string[]): Promise<Titles> {
  if (!variantIds.length) {
    return new Map()
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "product.title"],
    filters: { id: variantIds },
  })
  return new Map(
    data.map((variant: any) => [variant.id, { product: variant.product?.title, variant: variant.title }]),
  )
}

/**
 * The lines to show: what a reminder told the buyer when the event carries
 * them, otherwise the order's items priced for its next charge. Prices are
 * left out when they cannot be worked out: a notice must never fail for them.
 */
async function linesOf(
  container: MedusaContainer,
  order: Parameters<typeof checkRunItems>[1] & { next_ship_on?: string | null },
  told: StandingOrderEventData["lines"],
): Promise<readonly RunCartLine[]> {
  if (told?.length) {
    return told
  }
  try {
    const today = todayIn(new Date())
    const chargeDay = order.next_ship_on ? chargeOn(order.next_ship_on) : today
    return (await checkRunItems(container, order, order.items, chargeDay > today ? chargeDay : today)).lines
  } catch {
    return []
  }
}

/**
 * Reads what a standing order event is told with: the order, its run, the
 * buyer, the company and the items with their titles. Null when the order is
 * gone.
 */
export async function loadNoticeInput(
  container: MedusaContainer,
  event: NoticeInput["event"],
  data: StandingOrderEventData,
  notifyEmail: string,
): Promise<NoticeInput | null> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [order] = await service.listStandingOrders({ id: data.id }, { relations: ["items"] })
  if (!order) {
    return null
  }
  const run = data.run_id ? await service.retrieveStandingOrderRun(data.run_id) : null

  const [{ data: customers }, { data: companies }] = await Promise.all([
    query.graph({
      entity: "customer",
      fields: ["email", "first_name", "last_name"],
      filters: { id: order.customer_id },
    }),
    query.graph({ entity: "company", fields: ["name"], filters: { id: order.company_id } }),
  ])

  const lines = await linesOf(container, order as never, data.lines)
  const sources: { variant_id: string; quantity: number; unit?: number }[] = lines.length ? [...lines] : order.items
  const titles = await titlesOf(container, sources.map(({ variant_id }) => variant_id))
  const items: NoticeItem[] = sources.map(({ variant_id, quantity, unit }) => ({
    product_title: titles.get(variant_id)?.product,
    variant_title: titles.get(variant_id)?.variant,
    quantity: Number(quantity),
    unit_price: unit ?? null,
  }))

  const address = order.shipping_address as { country_code?: string | null } | null
  return {
    event,
    standingOrder: {
      id: order.id,
      currency_code: order.currency_code,
      cadence_weeks: order.cadence_weeks,
      card_brand: order.card_brand,
      card_last4: order.card_last4,
      next_ship_on: order.next_ship_on,
      country_code: address?.country_code,
    },
    run: run
      ? {
          id: run.id,
          ship_on: run.ship_on,
          attempt: run.attempt,
          retry_on: run.retry_on,
          told_amount: run.told_amount === null ? null : Number(run.told_amount),
        }
      : null,
    items,
    reason: data.reason,
    buyer: customers[0] ?? {},
    companyName: companies[0]?.name,
    notifyEmail,
  }
}
