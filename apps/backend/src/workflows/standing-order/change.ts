import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { ICompanyModuleService } from "../../types"
import { COMPANY_MODULE } from "../../modules/company"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { usShippingAddressProblem } from "../../modules/us-sales-tax/cart-validation"
import { MANUAL_PROVIDER, STRIPE_CARD_PROVIDER } from "../../scripts/payment-providers"
import {
  chargeOn,
  rescheduledShipOn,
  resumeShipOn,
  todayIn,
  type CadenceWeeks,
  type ShipDay,
} from "../../utils/standing-order/dates"
import { estimateRun, toldLines } from "../../utils/standing-order/estimate"
import { StandingOrderEvents } from "../../utils/standing-order/event-names"
import { heldItems, type SavedItem } from "../../utils/standing-order/held-items"
import { isEnabled, percentOff, unitPrice } from "../../utils/standing-order/pricing"
import type { RunItem } from "../../utils/standing-order/run-items"
import { toCents } from "../../utils/standing-order/run-plan"
import { isInProgress, isOpenRun, OPEN_STATUSES } from "../../utils/standing-order/run-status"
import { priceBreaksFor } from "../../utils/wholesale-price-breaks-query"
import { finishRun } from "./finish-run"
import type { Order, Run } from "./run-context"
import { describeError } from "./run-errors"
import { whileOrderRunsLocked } from "./run-lock"

/** `paused_reason` of an order the buyer paused. */
export const PAUSED_BY_BUYER = "buyer"
/** `paused_reason` of an order an admin paused. */
export const PAUSED_BY_ADMIN = "admin"

/** Why a buyer's change was refused. Shown to the buyer. */
export const REFUSALS = {
  off: "Standing orders are turned off right now. You can still cancel.",
  canceled: "This standing order is canceled.",
  notActive: "Only an active standing order can be changed this way.",
  notPaused: "Only a paused standing order can be resumed.",
  companyNotApproved: "The business is not approved, so its standing order can't be resumed.",
  adminPaused: "Guirui paused this standing order. Contact Guirui to resume it.",
  noCard: "Add a card before resuming this standing order.",
  stillCharging: "Your last shipment is still being closed. Try resuming again in an hour.",
  noOpenRun: "There is no upcoming shipment to skip.",
  tooLate: "The next shipment is already being charged, so it can no longer be skipped.",
  country: "We can't ship this standing order to that country.",
  notYourCard: "That card can't be used. Add it again and try once more.",
  noCards: "Cards can't be saved right now.",
  totalRose: "The total has gone up since it was shown to you. Review the new total, then save again.",
} as const

/** A change the buyer may not make now. `status` is the HTTP status to answer with. */
export class ChangeRefused extends Error {
  readonly name = "ChangeRefused"

  constructor(
    readonly status: 400 | 409,
    message: string,
  ) {
    super(message)
  }
}

export type StandingOrderChange = {
  items?: RunItem[]
  /** The total the buyer was shown for `items`. A higher total now refuses the change. */
  expectedTotal?: number
  weeks?: CadenceWeeks
  day?: ShipDay
  shipping_address?: Record<string, unknown>
}

const serviceOf = (container: MedusaContainer): StandingOrderModuleService =>
  container.resolve(STANDING_ORDER_MODULE)

const readOrder = (container: MedusaContainer, id: string): Promise<Order> =>
  serviceOf(container).retrieveStandingOrder(id, { relations: ["items"] }) as unknown as Promise<Order>

/** Tells the rest of the system after the writes; a failing event bus is only logged. */
async function emitOrderEvent(
  container: MedusaContainer,
  name: (typeof StandingOrderEvents)["Paused" | "Canceled"],
  id: string,
  reason?: string,
): Promise<void> {
  try {
    await container.resolve(Modules.EVENT_BUS).emit({
      name,
      data: { id, at: new Date().toISOString(), ...(reason ? { reason } : {}) },
    })
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Standing order] Order ${id}: ${name} was not emitted: ${describeError(error)}`)
  }
}

/**
 * Ends the runs nothing has started on (`isOpenRun`). The order is no longer
 * active, so none is planned after them. A started run is left to the job,
 * which ends it once it sees the order is not active (see `nextStep`).
 */
async function endOpenRuns(container: MedusaContainer, runs: readonly Run[], today: string): Promise<void> {
  for (const run of runs.filter(isOpenRun)) {
    await finishRun(serviceOf(container), { runId: run.id, today, run: { status: "skipped" } })
  }
}

/**
 * A run the buyer may still change: nothing started on it, and not a held run
 * an admin made due again (it has a `retry_on`), which waits for the job and
 * must never stand between the buyer and their next shipment.
 */
const isUpcomingRun = (run: Run): boolean => isOpenRun(run) && !run.retry_on

/** Whether a total is above the one shown, in cents. A change with items and no shown total is refused. */
const isAboveShown = (total: number, shown: number | undefined): boolean =>
  shown === undefined || toCents(total) > toCents(shown)

/** A saved card a run can charge. The manual provider stands in for one in tests. */
export const hasCard = (order: { provider_id: string; payment_method_id: string | null }): boolean =>
  order.provider_id === STRIPE_CARD_PROVIDER
    ? Boolean(order.payment_method_id)
    : order.provider_id === MANUAL_PROVIDER && process.env.NODE_ENV === "test"

/** The address, with its country in the order's region and a US ZIP that tax can use. */
async function checkedAddress(
  container: MedusaContainer,
  regionId: string,
  address: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [region],
  } = await query.graph({ entity: "region", fields: ["countries.iso_2"], filters: { id: regionId } })
  const country = String(address.country_code).toLowerCase()
  if (!(region?.countries ?? []).some((one) => String(one?.iso_2).toLowerCase() === country)) {
    throw new ChangeRefused(400, REFUSALS.country)
  }
  const checked = { ...address, country_code: country }
  const problem = usShippingAddressProblem(checked as never)
  if (problem) {
    throw new ChangeRefused(400, problem)
  }
  return checked
}

/** The new items with their held prices, by the rule in `heldItems`. */
async function heldItemsFor(
  container: MedusaContainer,
  order: Order,
  items: readonly RunItem[],
  today: string,
): Promise<SavedItem[]> {
  const breaks = await priceBreaksFor(container, {
    customerId: order.customer_id,
    regionId: order.region_id,
    currencyCode: order.currency_code,
    variantIds: items.map(({ variant_id }) => variant_id),
  })
  const discount = percentOff(process.env)
  return heldItems({
    saved: order.items,
    next: items,
    today,
    priceOf: (variantId, quantity) =>
      unitPrice({ breaks: breaks[variantId] ?? [], quantity, percentOff: discount, on: today }),
  })
}

/**
 * Changes a standing order's items, cadence, ship day or address, under the
 * lock of every run that has not ended, so the job neither reminds nor charges
 * one meanwhile.
 *
 * Before the open run's charge day:
 * - a new cadence or ship day moves the run: the new cadence is counted from
 *   the shipment before it, on the new day, at least 5 days away (see
 *   `rescheduledShipOn`); it is reminded again;
 * - new items or a new address on a run already reminded are estimated, and
 *   the total and lines the buyer now sees replace what the run was told.
 * From the charge day, or while a run is being charged, the change is saved
 * for the following run: the run keeps the lines it was told, and the next
 * date is worked out from the new cadence and ship day when it ends.
 *
 * New items are always estimated, and a problem refuses the change, as does
 * a total above the one the buyer was shown for them (`expectedTotal`).
 */
export async function changeStandingOrder(
  container: MedusaContainer,
  orderId: string,
  change: StandingOrderChange,
  now: Date = new Date(),
): Promise<void> {
  if (change.items && !isEnabled(process.env)) {
    throw new ChangeRefused(409, REFUSALS.off)
  }
  const today = todayIn(now)
  await whileOrderRunsLocked(container, orderId, async (runs) => {
    const order = await readOrder(container, orderId)
    if (order.status === "canceled") {
      throw new ChangeRefused(409, REFUSALS.canceled)
    }
    const open = runs.find(isUpcomingRun)
    const changeable = open && !runs.some(isInProgress) && today < chargeOn(open.ship_on) ? open : null
    const address = change.shipping_address
      ? await checkedAddress(container, order.region_id, change.shipping_address)
      : undefined
    const weeks = (change.weeks ?? order.cadence_weeks) as CadenceWeeks
    const day = (change.day ?? order.ship_day) as ShipDay
    const rescheduled = weeks !== order.cadence_weeks || day !== order.ship_day

    const moved = rescheduled && changeable
      ? {
          id: changeable.id,
          ship_on: rescheduledShipOn({
            shipOn: changeable.ship_on,
            oldWeeks: order.cadence_weeks as CadenceWeeks,
            weeks,
            day,
            today,
          }),
          status: "scheduled",
          reminded_at: null,
          told_amount: null,
          told_lines: null,
        }
      : null
    const retell = !moved && changeable?.status === "reminded" && Boolean(change.items || address)
    const estimate = change.items || retell ? await estimateRun(container, orderId, change.items, address) : null
    if (estimate?.problem) {
      throw new ChangeRefused(400, estimate.problem)
    }
    // The buyer agrees to the total they saw. One that rose since is never
    // saved as what they were told.
    if (change.items && estimate && isAboveShown(estimate.total, change.expectedTotal)) {
      throw new ChangeRefused(409, REFUSALS.totalRose)
    }
    const retold = retell && changeable && estimate
      ? { id: changeable.id, told_amount: estimate.total, told_lines: toldLines(estimate.lines) }
      : null

    const saved = await serviceOf(container).changeStandingOrder({
      id: orderId,
      order: {
        ...(rescheduled ? { cadence_weeks: weeks, ship_day: day } : {}),
        ...(address ? { shipping_address: address } : {}),
      },
      items: change.items ? await heldItemsFor(container, order, change.items, today) : undefined,
      run: moved ?? retold ?? undefined,
    })
    if (!saved) {
      throw new ChangeRefused(409, REFUSALS.canceled)
    }
  })
}

/**
 * Skips the upcoming run the buyer sees, before its charge day: it ends
 * skipped and the next one is planned a cadence later. Refused when that run
 * is being charged by then, even when another run could be skipped instead.
 */
export async function skipNextRun(
  container: MedusaContainer,
  orderId: string,
  now: Date = new Date(),
): Promise<void> {
  if (!isEnabled(process.env)) {
    throw new ChangeRefused(409, REFUSALS.off)
  }
  const service = serviceOf(container)
  const today = todayIn(now)
  const seen = await service.listStandingOrderRuns(
    { standing_order_id: orderId, status: [...OPEN_STATUSES] } as never,
    { order: { ship_on: "ASC" } },
  )
  const target = (seen as unknown as Run[]).find(isUpcomingRun)
  if (!target) {
    throw new ChangeRefused(409, REFUSALS.noOpenRun)
  }
  await whileOrderRunsLocked(container, orderId, async (runs) => {
    if ((await readOrder(container, orderId)).status !== "active") {
      throw new ChangeRefused(409, REFUSALS.notActive)
    }
    const run = runs.find(({ id }) => id === target.id)
    if (!run || !isUpcomingRun(run) || today >= chargeOn(run.ship_on)) {
      throw new ChangeRefused(409, REFUSALS.tooLate)
    }
    await finishRun(service, { runId: run.id, today, run: { status: "skipped" } })
  })
}

/**
 * Pauses an active standing order. Its open runs end skipped and none is
 * planned; a run being charged is left to end on its own. The buyer is told
 * once, by the call that paused it. Pausing a paused order changes nothing
 * but ends open runs a failed call left behind.
 */
async function pauseOrder(
  container: MedusaContainer,
  orderId: string,
  reason: typeof PAUSED_BY_BUYER | typeof PAUSED_BY_ADMIN,
  now: Date,
): Promise<void> {
  const today = todayIn(now)
  await whileOrderRunsLocked(container, orderId, async (runs) => {
    if (await serviceOf(container).pauseStandingOrder({ id: orderId, reason })) {
      await emitOrderEvent(container, StandingOrderEvents.Paused, orderId, reason)
    } else if ((await readOrder(container, orderId)).status !== "paused") {
      throw new ChangeRefused(409, REFUSALS.notActive)
    }
    await endOpenRuns(container, runs, today)
  })
}

export const pauseByBuyer = (container: MedusaContainer, orderId: string, now: Date = new Date()) =>
  pauseOrder(container, orderId, PAUSED_BY_BUYER, now)

export const pauseByAdmin = (container: MedusaContainer, orderId: string, now: Date = new Date()) =>
  pauseOrder(container, orderId, PAUSED_BY_ADMIN, now)

/**
 * Resumes a paused standing order that has a card, with a run on its ship day
 * at least 5 days away, so a reminder goes out first. The caller checks that
 * the business is approved.
 */
export const resumeByBuyer = (container: MedusaContainer, orderId: string, now: Date = new Date()) =>
  resumeOrder(container, orderId, now, async (order) => {
    if (order.paused_reason === PAUSED_BY_ADMIN) {
      throw new ChangeRefused(409, REFUSALS.adminPaused)
    }
  })

/** As the buyer's resume, and the business must be approved: the admin route has no such check before it. */
export async function resumeByAdmin(
  container: MedusaContainer,
  orderId: string,
  now: Date = new Date(),
): Promise<void> {
  return resumeOrder(container, orderId, now, async (order) => {
    const status = await container
      .resolve<ICompanyModuleService>(COMPANY_MODULE)
      .retrieveCompany(order.company_id, { select: ["id", "status"] })
      .then((company: { status: string }) => company.status)
      .catch(() => null)
    if (status !== "approved") {
      throw new ChangeRefused(409, REFUSALS.companyNotApproved)
    }
  })
}

async function resumeOrder(
  container: MedusaContainer,
  orderId: string,
  now: Date,
  check: (order: Order) => Promise<void> = async () => undefined,
): Promise<void> {
  if (!isEnabled(process.env)) {
    throw new ChangeRefused(409, REFUSALS.off)
  }
  const today = todayIn(now)
  await whileOrderRunsLocked(container, orderId, async (runs) => {
    const order = await readOrder(container, orderId)
    if (order.status !== "paused") {
      throw new ChangeRefused(409, REFUSALS.notPaused)
    }
    await check(order)
    if (!hasCard(order)) {
      throw new ChangeRefused(409, REFUSALS.noCard)
    }
    // A run started before the pause is ended by the job (its payment may need
    // canceling at Stripe), or settled. Resuming first would charge it too.
    if (runs.some(isInProgress)) {
      throw new ChangeRefused(409, REFUSALS.stillCharging)
    }
    await endOpenRuns(container, runs, today)
    const shipOn = resumeShipOn(today, order.ship_day as ShipDay)
    if (!(await serviceOf(container).resumeStandingOrder({ id: orderId, shipOn }))) {
      throw new ChangeRefused(409, REFUSALS.notPaused)
    }
  })
}

/**
 * Cancels a standing order, for the buyer or an admin, at once, with the switch off too. Its open runs end
 * skipped and none is planned; a run being charged is left to end on its own,
 * and the job charges nothing more once it sees the order canceled. The buyer
 * is told once, by the call that canceled it. Canceling again changes nothing
 * but ends open runs a failed call left behind.
 */
export async function cancelByBuyer(
  container: MedusaContainer,
  orderId: string,
  now: Date = new Date(),
): Promise<void> {
  const today = todayIn(now)
  await whileOrderRunsLocked(container, orderId, async (runs) => {
    if (await serviceOf(container).cancelStandingOrder(orderId)) {
      await emitOrderEvent(container, StandingOrderEvents.Canceled, orderId)
    }
    await endOpenRuns(container, runs, today)
  })
}

/** An admin cancels exactly as the buyer does: the same writes and the same event. */
export const cancelByAdmin = cancelByBuyer
