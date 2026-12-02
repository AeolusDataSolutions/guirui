import type StandingOrderModuleService from "../../modules/standing-order/service"
import type { Intent } from "../../utils/standing-order/stripe-intents"
import type { RunContext } from "./run-context"

/** A clock can differ a little from Stripe's. */
const CLOCK_SLACK_MS = 10 * 60 * 1000

/**
 * Every intent Stripe holds for this run, including one whose id never reached
 * the run because the process died while Medusa was creating it. Empty when
 * there is no cart, so no intent could have been made.
 */
export async function intentsAtStripe({ run, customer, cart, gateway }: RunContext): Promise<Intent[]> {
  if (!gateway?.isStripe || !cart || !customer.accountHolderId) {
    return []
  }
  return gateway.intentsForRun({
    customerId: customer.accountHolderId,
    runId: run.id,
    since: new Date(cart.createdAt.getTime() - CLOCK_SLACK_MS),
  })
}

/**
 * Stores the run's payment unless it already has one, and says whether the
 * run's payment is now this one. A run's payment is never replaced: only the
 * stored one is ever confirmed.
 */
export async function storeIntentId(
  service: StandingOrderModuleService,
  runId: string,
  sessionId: string,
  intentId: string,
): Promise<boolean> {
  const { payment_intent_id } = await service.retrieveStandingOrderRun(runId)
  if (payment_intent_id) {
    return payment_intent_id === intentId
  }
  await service.updateStandingOrderRuns({
    id: runId,
    payment_session_id: sessionId,
    payment_intent_id: intentId,
  })
  return true
}
