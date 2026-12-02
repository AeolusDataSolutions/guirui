import type { Context } from "@medusajs/framework/types"
import type { EntityManager } from "@medusajs/framework/mikro-orm/knex"
import {
  InjectManager,
  InjectTransactionManager,
  MedusaContext,
  MedusaService,
} from "@medusajs/framework/utils"
import {
  addDays,
  followingShipOn,
  type CadenceWeeks,
  type ShipDay,
} from "../../utils/standing-order/dates"
import type { SavedItem } from "../../utils/standing-order/held-items"
import { isFinished } from "../../utils/standing-order/run-status"
import { StandingOrder, StandingOrderItem, StandingOrderRun } from "./models"

export type FinishRunInput = {
  runId: string
  /** Today in Los Angeles. */
  today: string
  run: {
    status: "succeeded" | "held" | "failed" | "skipped" | "needs_attention"
    order_id?: string
    last_error?: string | null
    refunded_at?: Date
  }
  /** Pauses the standing order for this reason, if it is active. */
  pauseReason?: string
}

/**
 * What ending a run did: false when it had already ended, "paused" when the
 * same transaction also paused its standing order, else "finished".
 */
export type FinishRunResult = false | "finished" | "paused"

export type ReopenHeldRunInput = {
  runId: string
  retryOn: string
  told?: { told_amount: number; told_lines: Record<string, unknown>; reminded_at: Date }
}

/** A buyer's change, worked out by the caller, applied at once. */
export type StandingOrderChangeInput = {
  id: string
  /** Fields of the standing order. */
  order?: Record<string, unknown>
  /** Replaces every item. */
  items?: SavedItem[]
  /**
   * Fields of one run. A `ship_on` given here is the earliest date: the run
   * lands on the first week from it that no other run of the order has, and
   * the order's `next_ship_on` follows it.
   */
  run?: { id: string; ship_on?: string } & Record<string, unknown>
}

class StandingOrderModuleService extends MedusaService({
  StandingOrder,
  StandingOrderItem,
  StandingOrderRun,
}) {
  /**
   * Ends a run, and plans the next one when the standing order is still active,
   * in one transaction: there is never a finished run without a next date, or
   * two next runs. Returns false, changing nothing, when the run had already
   * ended, and "paused" only when this call paused the order.
   */
  @InjectManager()
  async finishRun(
    input: FinishRunInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<FinishRunResult> {
    return this.finishRun_(input, sharedContext)
  }

  @InjectTransactionManager()
  protected async finishRun_(
    { runId, today, run, pauseReason }: FinishRunInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<FinishRunResult> {
    const found = await this.retrieveStandingOrderRun(runId, {}, sharedContext)
    // Locks the standing order's row, so a pause or a cancel by the buyer comes
    // either before this, and is seen, or after it.
    await (sharedContext.transactionManager as EntityManager).execute(
      "select id from standing_order where id = ? for update",
      [found.standing_order_id],
    )
    const current = await this.retrieveStandingOrderRun(runId, {}, sharedContext)
    if (isFinished(current.status)) {
      return false
    }

    await this.updateStandingOrderRuns({ id: runId, ...run }, sharedContext)
    const order = await this.retrieveStandingOrder(found.standing_order_id, {}, sharedContext)
    if (order.status === "canceled") {
      await this.updateStandingOrders({ id: order.id, next_ship_on: null }, sharedContext)
    } else if (order.status === "active" && pauseReason) {
      await this.updateStandingOrders(
        { id: order.id, status: "paused", paused_reason: pauseReason },
        sharedContext,
      )
      return "paused"
    } else if (order.status === "active") {
      await this.planNextRun_(order, current.ship_on, run.status === "skipped", today, sharedContext)
    }
    return "finished"
  }

  /**
   * Pauses a standing order that is active, under the lock of its row, so a
   * cancel by the buyer comes either before this, and stays, or after it.
   * Its next date is left as it is. Returns false, changing nothing, when the
   * order was not active.
   */
  @InjectManager()
  async pauseStandingOrder(
    input: { id: string; reason: string },
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    return this.pauseStandingOrder_(input, sharedContext)
  }

  @InjectTransactionManager()
  protected async pauseStandingOrder_(
    { id, reason }: { id: string; reason: string },
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    await (sharedContext.transactionManager as EntityManager).execute(
      "select id from standing_order where id = ? for update",
      [id],
    )
    const order = await this.retrieveStandingOrder(id, {}, sharedContext)
    if (order.status !== "active") {
      return false
    }
    await this.updateStandingOrders({ id, status: "paused", paused_reason: reason }, sharedContext)
    return true
  }

  /**
   * Applies a buyer's change to a standing order, its items and a run in one
   * transaction, under the lock of the order's row. Returns false, changing
   * nothing, when the order is canceled.
   */
  @InjectManager()
  async changeStandingOrder(
    input: StandingOrderChangeInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    return this.changeStandingOrder_(input, sharedContext)
  }

  @InjectTransactionManager()
  protected async changeStandingOrder_(
    { id, order: fields = {}, items, run }: StandingOrderChangeInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    const order = await this.lockOrder_(id, sharedContext)
    if (order.status === "canceled") {
      return false
    }
    let orderFields = fields
    if (run) {
      const shipOn = run.ship_on
        ? await this.freeShipOn_(id, run.ship_on, run.id, sharedContext)
        : undefined
      await this.updateStandingOrderRuns(
        shipOn ? { ...run, ship_on: shipOn } : run,
        sharedContext,
      )
      orderFields = shipOn ? { ...orderFields, next_ship_on: shipOn } : orderFields
    }
    if (items) {
      const old = await this.listStandingOrderItems(
        { standing_order_id: id },
        { select: ["id"] },
        sharedContext,
      )
      await this.deleteStandingOrderItems(old.map((item) => item.id), sharedContext)
      await this.createStandingOrderItems(
        items.map((item) => ({ ...item, standing_order_id: id })) as never,
        sharedContext,
      )
    }
    if (Object.keys(orderFields).length) {
      await this.updateStandingOrders({ id, ...orderFields }, sharedContext)
    }
    return true
  }

  /**
   * Cancels a standing order under the lock of its row: no next date, and no
   * run is planned after this. Returns false when it was already canceled.
   */
  @InjectManager()
  async cancelStandingOrder(
    id: string,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    return this.cancelStandingOrder_(id, sharedContext)
  }

  @InjectTransactionManager()
  protected async cancelStandingOrder_(
    id: string,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    const order = await this.lockOrder_(id, sharedContext)
    if (order.status === "canceled") {
      return false
    }
    await this.updateStandingOrders(
      { id, status: "canceled", next_ship_on: null, skip_next: false },
      sharedContext,
    )
    return true
  }

  /**
   * Resumes a paused standing order under the lock of its row, with a new run
   * on the first week from `shipOn` that no run of the order has. Returns the
   * new date, or null, changing nothing, when the order was not paused.
   */
  @InjectManager()
  async resumeStandingOrder(
    input: { id: string; shipOn: string },
    @MedusaContext() sharedContext: Context = {},
  ): Promise<string | null> {
    return this.resumeStandingOrder_(input, sharedContext)
  }

  @InjectTransactionManager()
  protected async resumeStandingOrder_(
    { id, shipOn }: { id: string; shipOn: string },
    @MedusaContext() sharedContext: Context = {},
  ): Promise<string | null> {
    const order = await this.lockOrder_(id, sharedContext)
    if (order.status !== "paused") {
      return null
    }
    const next = await this.freeShipOn_(id, shipOn, null, sharedContext)
    await this.createStandingOrderRuns(
      { standing_order_id: id, ship_on: next, status: "scheduled" },
      sharedContext,
    )
    await this.updateStandingOrders(
      { id, status: "active", paused_reason: null, next_ship_on: next, skip_next: false },
      sharedContext,
    )
    return next
  }

  /**
   * Makes a held run due again, as an admin's retry: reminded, to be tried on
   * `retryOn`, with nothing of its earlier cart or payment, under the lock of
   * the order's row so a pause or a cancel comes either before this, and the
   * run is left as it is, or after it. `told` replaces what the run was told,
   * for a run reminded again now. Returns false, changing nothing, when the run
   * is no longer held, has a payment now, or its order is not active.
   */
  @InjectManager()
  async reopenHeldRun(
    input: ReopenHeldRunInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    return this.reopenHeldRun_(input, sharedContext)
  }

  @InjectTransactionManager()
  protected async reopenHeldRun_(
    { runId, retryOn, told }: ReopenHeldRunInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    const found = await this.retrieveStandingOrderRun(runId, {}, sharedContext)
    const order = await this.lockOrder_(found.standing_order_id, sharedContext)
    const run = await this.retrieveStandingOrderRun(runId, {}, sharedContext)
    if (run.status !== "held" || run.payment_intent_id || order.status !== "active") {
      return false
    }
    await this.updateStandingOrderRuns(
      {
        id: runId,
        status: "reminded",
        retry_on: retryOn,
        cart_id: null,
        payment_session_id: null,
        confirmed_attempt: 0,
        attempt: 1,
        completion_attempts: 0,
        last_error: null,
        ...(told ?? {}),
      },
      sharedContext,
    )
    return true
  }

  /** Locks the order's row for the rest of the transaction and reads it. */
  @InjectTransactionManager()
  protected async lockOrder_(id: string, @MedusaContext() sharedContext: Context = {}) {
    await (sharedContext.transactionManager as EntityManager).execute(
      "select id from standing_order where id = ? for update",
      [id],
    )
    return this.retrieveStandingOrder(id, {}, sharedContext)
  }

  /** `from`, or the first week after it, on which the order has no run but `exceptRunId`. */
  @InjectTransactionManager()
  protected async freeShipOn_(
    orderId: string,
    from: string,
    exceptRunId: string | null,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<string> {
    const runs = await this.listStandingOrderRuns(
      { standing_order_id: orderId, ship_on: { $gte: from } } as never,
      { select: ["id", "ship_on"] },
      sharedContext,
    )
    const taken = new Set(runs.filter(({ id }) => id !== exceptRunId).map(({ ship_on }) => ship_on))
    let date = from
    while (taken.has(date)) {
      date = addDays(date, 7)
    }
    return date
  }

  @InjectTransactionManager()
  protected async planNextRun_(
    order: { id: string; cadence_weeks: number; ship_day: number },
    shipOn: string,
    skipped: boolean,
    today: string,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<void> {
    const skip = skipped ? { skip_next: false } : {}
    // A held run that is tried again was already followed by its next run.
    const [later] = await this.listStandingOrderRuns(
      { standing_order_id: order.id, ship_on: { $gt: shipOn } },
      { select: ["id"], take: 1 },
      sharedContext,
    )
    if (later) {
      await this.updateStandingOrders({ id: order.id, ...skip }, sharedContext)
      return
    }
    const next = followingShipOn({
      shipOn,
      weeks: order.cadence_weeks as CadenceWeeks,
      day: order.ship_day as ShipDay,
      today,
    })
    await this.createStandingOrderRuns(
      { standing_order_id: order.id, ship_on: next, status: "scheduled" },
      sharedContext,
    )
    await this.updateStandingOrders({ id: order.id, next_ship_on: next, ...skip }, sharedContext)
  }
}

export default StandingOrderModuleService
