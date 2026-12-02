import { usShippingAddressProblem } from "../../modules/us-sales-tax/cart-validation"
import { isUsSalesTaxEnabled } from "../../modules/us-sales-tax/constants"
import { checkSpendingLimit } from "../../utils/check-spending-limit"
import { chargeOn } from "../../utils/standing-order/dates"
import { capAtTold, isEnabled } from "../../utils/standing-order/pricing"
import type { RunCartLine } from "../../utils/standing-order/run-cart"
import { checkRunItems } from "../../utils/standing-order/run-items"
import type { ToldLine } from "../../utils/standing-order/event-names"
import { isPastLateLimit, toCents, type RunFacts } from "../../utils/standing-order/run-plan"
import type { RunContext } from "./run-context"

const MINUTE_MS = 60 * 1000

export const CHARGE_PROBLEMS = {
  provider: "The payment provider cannot charge repeat orders.",
  card: "The saved card can no longer be used.",
  spendingLimit: "The total is more than the buyer's spending limit.",
  totalChanged: "The total changed after the payment was prepared.",
} as const

/**
 * Whether the next step could lead to a charge, so the goods and card matter.
 * A late run is held whatever they are, so nothing that could fail is read.
 */
const couldCharge = ({ deps, order, run, orderId, intent, today }: RunContext): boolean =>
  isEnabled(deps.env) &&
  !isPastLateLimit({ shipOn: run.ship_on, retryOn: run.retry_on, today }) &&
  order.status === "active" &&
  !orderId &&
  today >= (run.retry_on ?? chargeOn(run.ship_on)) &&
  (!intent || (intent.status.startsWith("requires_") && run.confirmed_attempt < run.attempt))

/** Checks the cart would fail on when it is completed, after the charge. */
function cartProblem({ deps, customer, cart, intent }: RunContext): string | null {
  if (!cart) {
    return null
  }
  if (intent && intent.amount !== toCents(cart.total)) {
    return CHARGE_PROBLEMS.totalChanged
  }
  const overLimit = checkSpendingLimit(
    { total: cart.total } as never,
    { employee: { spending_limit: customer.spendingLimit } } as never,
  )
  if (overLimit) {
    return CHARGE_PROBLEMS.spendingLimit
  }
  return isUsSalesTaxEnabled(deps.env) ? usShippingAddressProblem(cart.shippingAddress) : null
}

/**
 * Whether the saved card can be charged for this buyer. Stripe only charges a
 * saved card for the customer it belongs to: before the payment exists that is
 * the customer Medusa will create it for, afterwards the payment's own.
 */
async function cardProblem({ order, customer, gateway, intent }: RunContext): Promise<string | null> {
  if (!gateway) {
    return CHARGE_PROBLEMS.provider
  }
  if (!gateway.isStripe || (intent && intent.paymentMethodId === order.payment_method_id)) {
    return null
  }
  const owner = intent ? intent.customerId : customer.accountHolderId
  const method = order.payment_method_id
    ? await gateway.paymentMethod(order.payment_method_id)
    : null
  return method?.type === "card" && owner && method.customerId === owner
    ? null
    : CHARGE_PROBLEMS.card
}

async function chargeProblem(
  context: RunContext,
): Promise<{ lines: RunCartLine[]; problem: string | null }> {
  const { container, order, run, cart, today } = context
  const on = chargeOn(run.ship_on)
  // Edits made since the cart was built, or since the reminder told its lines,
  // are for the following run. Told lines never cost more than told.
  const told = cart ? null : (run.told_lines as ToldLine[] | null)
  const { lines, problem } = await checkRunItems(
    container,
    order,
    cart ? cart.items : (told ?? order.items),
    on > today ? on : today,
  )
  return {
    lines: told ? capAtTold(lines, told) : lines,
    problem: problem ?? cartProblem(context) ?? (await cardProblem(context)),
  }
}

/** Turns what was read about a run into what decides its next step. */
export async function factsOf(
  context: RunContext,
): Promise<{ facts: RunFacts; lines: RunCartLine[] }> {
  const { deps, run, order, customer, cart, orderId, intent, now, today } = context
  const { lines, problem } = couldCharge(context)
    ? await chargeProblem(context)
    : { lines: [], problem: null }
  const completedAt = run.last_completion_at ? new Date(run.last_completion_at) : null
  return {
    lines,
    facts: {
      enabled: isEnabled(deps.env),
      orderStatus: order.status,
      companyStatus: customer.companyStatus,
      today,
      shipOn: run.ship_on,
      skipNext: order.skip_next,
      remindedAt: run.reminded_at ? new Date(run.reminded_at).toISOString() : null,
      toldAmount: run.told_amount === null ? null : Number(run.told_amount),
      total: cart ? cart.total : null,
      itemProblem: problem,
      attempt: run.attempt,
      retryOn: run.retry_on,
      confirmedAttempt: run.confirmed_attempt,
      completionAttempts: run.completion_attempts,
      minutesSinceCompletion: completedAt
        ? (now.getTime() - completedAt.getTime()) / MINUTE_MS
        : null,
      cartId: run.cart_id,
      orderIdForCart: orderId,
      intent: intent && {
        id: intent.id,
        status: intent.status,
        refunded: intent.refunded || run.refunded_at !== null,
      },
    },
  }
}
