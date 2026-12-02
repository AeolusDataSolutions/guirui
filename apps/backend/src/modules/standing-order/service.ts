import type { Context } from "@medusajs/framework/types"
import type { EntityManager } from "@medusajs/framework/mikro-orm/knex"
import {
  InjectManager,
  InjectTransactionManager,
  MedusaContext,
  MedusaService,
} from "@medusajs/framework/utils"
import {
  followingShipOn,
  type CadenceWeeks,
  type ShipDay,
} from "../../utils/standing-order/dates"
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

class StandingOrderModuleService extends MedusaService({
  StandingOrder,
  StandingOrderItem,
  StandingOrderRun,
}) {
  /**
   * Ends a run, and plans the next one when the standing order is still active,
   * in one transaction: there is never a finished run without a next date, or
   * two next runs. Returns false, changing nothing, when the run had already
   * ended.
   */
  @InjectManager()
  async finishRun(
    input: FinishRunInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
    return this.finishRun_(input, sharedContext)
  }

  @InjectTransactionManager()
  protected async finishRun_(
    { runId, today, run, pauseReason }: FinishRunInput,
    @MedusaContext() sharedContext: Context = {},
  ): Promise<boolean> {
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
    } else if (order.status === "active") {
      await this.planNextRun_(order, current.ship_on, run.status === "skipped", today, sharedContext)
    }
    return true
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
