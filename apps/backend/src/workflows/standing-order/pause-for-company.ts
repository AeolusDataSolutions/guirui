import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { todayIn } from "../../utils/standing-order/dates"
import { StandingOrderEvents } from "../../utils/standing-order/event-names"
import { isOpenRun } from "../../utils/standing-order/run-status"
import { describeError } from "./run-errors"
import { whileRunLocked } from "./run-lock"

export const COMPANY_SUSPENDED = "company_suspended"

/** Ends the runs of a paused order that nothing has started on (`isOpenRun`): nothing is taken. */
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
        // A worker may have started it since. The job ends it then, as the order is paused.
        if (!isOpenRun(run)) {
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
 * when someone resumes. Runs nothing started on end as skipped; a started run
 * is left to the job, which ends it, or settles a payment that was taken. Reinstating the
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
