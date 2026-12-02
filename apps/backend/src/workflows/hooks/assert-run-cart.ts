import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { RUN_ID_METADATA_KEY } from "../../utils/standing-order/reserved-metadata"
import { COMPLETIONS_CLOSED } from "../../utils/standing-order/run-plan"

type CartLike = {
  completed_at?: unknown
  metadata?: Record<string, unknown> | null
}

/**
 * Refuses to place an order for a standing order run whose payment was, or is
 * being, refunded. Stripe keeps a refunded payment as "succeeded" and can repeat
 * its webhook for days, so Medusa would otherwise still complete the cart.
 */
export async function assertRunCartMayComplete(
  container: MedusaContainer,
  cart: CartLike,
): Promise<void> {
  const runId = cart.metadata?.[RUN_ID_METADATA_KEY]
  if (typeof runId !== "string" || cart.completed_at) {
    return
  }
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const [run] = await service.listStandingOrderRuns({ id: runId }, { take: 1 })
  if (run && (run.refunded_at || run.completion_attempts >= COMPLETIONS_CLOSED)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "The payment of this standing order run was refunded.",
    )
  }
}
