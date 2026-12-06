import type { MedusaContainer } from "@medusajs/framework/types"
import type { InferTypeOf } from "@medusajs/framework/types"
import { STANDING_ORDER_MODULE } from "../../../modules/standing-order"
import type {
  StandingOrder,
  StandingOrderItem,
  StandingOrderRun,
} from "../../../modules/standing-order/models"
import type StandingOrderModuleService from "../../../modules/standing-order/service"
import { CANADA_STRIPE_CARD_PROVIDER } from "../../../scripts/payment-providers"
import { chargeOn } from "../../../utils/standing-order/dates"
import { OPEN_STATUSES } from "../../../utils/standing-order/run-status"

/** Past and upcoming runs shown with a standing order, latest first. */
const RUNS_SHOWN = 12

type Order = InferTypeOf<typeof StandingOrder>
type Item = InferTypeOf<typeof StandingOrderItem>
type Run = InferTypeOf<typeof StandingOrderRun>

const amount = (value: unknown): number | null => (value == null ? null : Number(value))

/**
 * What a buyer sees of a run. Never its cart, payment, error text or anything
 * else from Stripe.
 */
const storeRun = (run: Run) => ({
  id: run.id,
  ship_on: run.ship_on,
  charge_on: chargeOn(run.ship_on),
  status: run.status,
  told_amount: amount(run.told_amount),
  told_lines: run.told_lines ?? null,
  reminded_at: run.reminded_at,
  retry_on: run.retry_on,
  // Tells a declined card's retry (2) from Guirui trying a held run again (1).
  attempt: run.attempt,
  order_id: run.order_id,
})

/**
 * What a buyer sees of a standing order: the card only as brand and last four,
 * and whether the card form should use the Canadian account.
 */
export const storeStandingOrder = (
  order: Order,
  items: readonly Item[],
  runs?: readonly Run[],
  upcomingRun?: Run | null,
) => ({
  id: order.id,
  status: order.status,
  paused_reason: order.paused_reason,
  cadence_weeks: order.cadence_weeks,
  ship_day: order.ship_day,
  next_ship_on: order.next_ship_on,
  next_charge_on: order.next_ship_on ? chargeOn(order.next_ship_on) : null,
  region_id: order.region_id,
  currency_code: order.currency_code,
  shipping_address: order.shipping_address,
  card: order.card_last4 ? { brand: order.card_brand, last4: order.card_last4 } : null,
  source_order_id: order.source_order_id,
  consent_version: order.consent_version,
  consented_at: order.consented_at,
  created_at: order.created_at,
  items: items.map((item) => ({
    variant_id: item.variant_id,
    quantity: item.quantity,
    held_amount: amount(item.held_amount),
    held_until: item.held_until,
  })),
  ...(runs ? {
    runs: runs.map(storeRun),
    uses_canadian_stripe: order.provider_id === CANADA_STRIPE_CARD_PROVIDER,
  } : {}),
  ...(upcomingRun !== undefined ? { upcoming_run: upcomingRun ? storeUpcomingRun(upcomingRun) : null } : {}),
})

/** The run a list row needs: when it ships, where it stands and what the buyer was told. */
const storeUpcomingRun = (run: Run) => ({
  ship_on: run.ship_on,
  charge_on: chargeOn(run.ship_on),
  status: run.status,
  told_amount: amount(run.told_amount),
  retry_on: run.retry_on,
})

const serviceOf = (container: MedusaContainer): StandingOrderModuleService =>
  container.resolve(STANDING_ORDER_MODULE)

/** The buyer's view of one standing order, with its latest runs. */
export async function retrieveStoreStandingOrder(container: MedusaContainer, id: string) {
  const service = serviceOf(container)
  const order = await service.retrieveStandingOrder(id, { relations: ["items"] })
  const runs = await service.listStandingOrderRuns(
    { standing_order_id: id },
    { order: { ship_on: "DESC" }, take: RUNS_SHOWN },
  )
  return storeStandingOrder(order as unknown as Order, order.items as unknown as Item[], runs as unknown as Run[])
}

/** The buyer's standing orders for their current business, newest first. */
export async function listStoreStandingOrders(
  container: MedusaContainer,
  { customerId, companyId }: { customerId: string; companyId: string },
) {
  const service = serviceOf(container)
  const orders = await service.listStandingOrders(
    { customer_id: customerId, company_id: companyId },
    { relations: ["items"], order: { created_at: "DESC" } },
  )
  const open = orders.length
    ? ((await service.listStandingOrderRuns(
        { standing_order_id: orders.map(({ id }) => id), status: [...OPEN_STATUSES] } as never,
        {
          select: ["id", "standing_order_id", "ship_on", "status", "told_amount", "retry_on"],
          order: { ship_on: "ASC" },
        },
      )) as unknown as (Run & { standing_order_id: string })[])
    : []
  return orders.map((order) =>
    storeStandingOrder(
      order as unknown as Order,
      order.items as unknown as Item[],
      undefined,
      open.find((run) => run.standing_order_id === order.id) ?? null,
    ),
  )
}
