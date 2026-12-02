import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { todayIn } from "../../utils/standing-order/dates"
import { StandingOrderEvents } from "../../utils/standing-order/event-names"
import { describeError } from "./run-errors"
import { whileRunLocked } from "./run-lock"

export const COMPANY_SUSPENDED = "company_suspended"

/** Ends the open runs of a paused order that have no payment: nothing is taken. */
async function skipUnpaidRuns(
  container: MedusaContainer,
  service: StandingOrderModuleService,
  orderId: string,
): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const runs = await service.listStandingOrderRuns(
    { standing_order_id: orderId, status: ["scheduled", "reminded"] } as never,
    { select: ["id"] },
  )
  for (const { id } of runs) {
    try {
      await whileRunLocked(container, id, async () => {
        const run = await service.retrieveStandingOrderRun(id)
        // A worker may have started it since: it has a payment now, or soon.
        if (!["scheduled", "reminded"].includes(run.status) || run.payment_intent_id) {
          return
        }
        // The order is paused, so no next run is planned.
        await service.finishRun({ runId: id, today: todayIn(new Date()), run: { status: "skipped" } })
      })
    } catch (error) {
      logger.error(`[Standing order] Run ${id} was not ended: ${describeError(error)}`)
    }
  }
}

/**
 * Pauses every active standing order of a company that was suspended, and
 * tells the buyer and the owner once for each. The next ship date stays, for
 * when someone resumes. Runs with no payment end as skipped; a run that has a
 * payment is left to its own processing, which settles it. Reinstating the
 * company does not resume anything.
 */
export async function pauseOrdersOfCompany(container: MedusaContainer, companyId: string): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const orders = await service.listStandingOrders(
    { company_id: companyId, status: ["active"] } as never,
    { select: ["id"], take: 1000 },
  )
  for (const { id } of orders) {
    try {
      if (!(await service.pauseStandingOrder({ id, reason: COMPANY_SUSPENDED }))) {
        continue
      }
      await skipUnpaidRuns(container, service, id)
      await container
        .resolve(Modules.EVENT_BUS)
        .emit({ name: StandingOrderEvents.Paused, data: { id, reason: COMPANY_SUSPENDED, at: new Date().toISOString() } })
    } catch (error) {
      logger.error(`[Standing order] Order ${id} was not paused: ${describeError(error)}`)
    }
  }
}
