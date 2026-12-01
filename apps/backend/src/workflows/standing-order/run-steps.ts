import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import {
  completeCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { RUN_ID_METADATA_KEY } from "../../utils/standing-order/reserved-metadata"
import { buildRunCart, deleteRunCart, type RunCart, type RunCartLine } from "../../utils/standing-order/run-cart"
import { isStockError, ITEM_PROBLEMS } from "../../utils/standing-order/run-items"
import { COMPLETIONS_CLOSED, RUN_REASONS, type Outcome } from "../../utils/standing-order/run-plan"
import { isRefusal } from "../../utils/standing-order/stripe-intents"
import { orderIdForCart } from "./cart-order"
import { hold, isTaken, needsAttention } from "./finish-run"
import type { RunContext } from "./run-context"
import { describeError } from "./run-errors"
import { whileCartLocked } from "./run-lock"

/** A clock can differ a little from Stripe's. */
const CLOCK_SLACK_MS = 10 * 60 * 1000

function required<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `The run has no ${what}.`)
  }
  return value
}

/** Builds the cart and stores its id. The run ends instead when the goods cannot ship. */
export async function createCart(
  context: RunContext,
  lines: readonly RunCartLine[],
): Promise<Outcome> {
  const { container, service, order, run } = context
  let cart: RunCart
  try {
    cart = await buildRunCart(container, {
      customerId: order.customer_id,
      regionId: order.region_id,
      currencyCode: order.currency_code,
      shippingAddress: order.shipping_address as Record<string, unknown>,
      lines,
      // company_id links the cart to the business, as the portal's own carts.
      metadata: { company_id: order.company_id, [RUN_ID_METADATA_KEY]: run.id },
    })
  } catch (error) {
    if (isStockError(error)) {
      return hold(context, ITEM_PROBLEMS.stock)
    }
    throw error
  }
  if (cart.shippingAmount > 0) {
    await deleteRunCart(container, cart.id)
    return hold(context, ITEM_PROBLEMS.shipping)
  }
  await service.updateStandingOrderRuns({ id: run.id, cart_id: cart.id, status: "processing" })
  return null
}

type Lost = "none" | "adopted" | "taken"

/**
 * Finds a payment Stripe already made for this run whose id never reached us,
 * because the process died while Medusa was creating the session. One whose
 * session is gone can never place an order, so it is canceled.
 */
async function adoptLostIntent(context: RunContext): Promise<Lost> {
  const { container, service, run, order, customer, cart, gateway } = context
  const { sessions, createdAt } = required(cart, "cart")
  if (!gateway?.isStripe || !customer.accountHolderId) {
    return "none"
  }
  const intents = await gateway.intentsForRun({
    customerId: customer.accountHolderId,
    runId: run.id,
    since: new Date(createdAt.getTime() - CLOCK_SLACK_MS),
  })
  for (const intent of intents) {
    const session = sessions.find(({ id }) => id === intent.metadata.session_id)
    if (!session || intent.status === "canceled") {
      if (isTaken((await gateway.cancel(intent.id)).status)) {
        return "taken"
      }
      continue
    }
    // Given the amount it already has, Medusa's Stripe provider stores this data
    // without calling Stripe. Completing the cart needs the id in it.
    await container.resolve(Modules.PAYMENT).updatePaymentSession({
      id: session.id,
      currency_code: order.currency_code,
      amount: intent.amount / 100,
      data: { ...(session.data as object), id: intent.id, amount: intent.amount, status: intent.status },
    })
    await service.updateStandingOrderRuns({
      id: run.id,
      payment_session_id: session.id,
      payment_intent_id: intent.id,
    })
    return "adopted"
  }
  return "none"
}

async function paymentCollectionId({ container, cart }: RunContext): Promise<string> {
  const { id, paymentCollectionId } = required(cart, "cart")
  if (paymentCollectionId) {
    return paymentCollectionId
  }
  const { result } = await createPaymentCollectionForCartWorkflow(container).run({
    input: { cart_id: id },
  })
  return result.id
}

/** Creates the payment, unconfirmed, and stores its ids. Nothing is charged. */
export async function createIntent(context: RunContext): Promise<Outcome> {
  const { container, service, order, run } = context
  const gateway = required(context.gateway, "payment provider")
  const lost = await adoptLostIntent(context)
  if (lost !== "none") {
    // Money for this run that no session leads to: never ask for more.
    return lost === "taken" ? needsAttention(context, RUN_REASONS.unknownPayment) : null
  }
  const { result: session } = await createPaymentSessionsWorkflow(container).run({
    input: {
      payment_collection_id: await paymentCollectionId(context),
      provider_id: order.provider_id,
      // Picks the Stripe customer the saved card belongs to.
      customer_id: order.customer_id,
      data: gateway.isStripe
        ? {
            payment_method_types: ["card"],
            // The provider would otherwise add {enabled: true}, which Stripe
            // refuses together with payment_method_types.
            automatic_payment_methods: { enabled: false },
            payment_method: order.payment_method_id,
            metadata: { [RUN_ID_METADATA_KEY]: run.id },
          }
        : {},
    },
  })
  // Null when Stripe's answer was lost: the next pass looks for the payment.
  const intentId = gateway.intentIdOf(session as { id: string; data?: unknown })
  if (!intentId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The payment was created without an answer from Stripe.",
    )
  }
  await service.updateStandingOrderRuns({
    id: run.id,
    payment_session_id: session.id,
    payment_intent_id: intentId,
  })
  return null
}

/** Charges the card. The only place that does. */
export async function confirm(context: RunContext): Promise<Outcome> {
  const { service, order, run } = context
  const gateway = required(context.gateway, "payment provider")
  const answer = await gateway.confirm(required(context.intent, "payment").id, {
    paymentMethod: required(order.payment_method_id, "card"),
    idempotencyKey: `standing-order-run-${run.id}-${run.attempt}`,
  })
  await service.updateStandingOrderRuns({
    id: run.id,
    confirmed_attempt: run.attempt,
    last_error: answer.error,
  })
  return null
}

/**
 * Places the order. The try is counted before it starts, so a crash inside it
 * counts too. A failure is recorded and left to the next pass; the order itself
 * is picked up from the cart.
 */
export async function complete(context: RunContext): Promise<Outcome> {
  const { container, service, run, now } = context
  const cartId = required(run.cart_id, "cart")
  await service.updateStandingOrderRuns({
    id: run.id,
    completion_attempts: run.completion_attempts + 1,
    last_completion_at: now,
  })
  try {
    await completeCartWorkflow(container).run({ input: { id: cartId } })
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Standing order] Run ${run.id}: the paid order was not placed: ${describeError(error)}`)
    await service.updateStandingOrderRuns({ id: run.id, last_error: describeError(error) })
  }
  return null
}

/**
 * Gives the money back. The cart is locked, so no completion is under way, and
 * closed first, so none can start afterwards.
 */
export async function refund(context: RunContext): Promise<Outcome> {
  const { container, service, run, now } = context
  const gateway = required(context.gateway, "payment provider")
  const cartId = required(run.cart_id, "cart")
  const refused = await whileCartLocked(container, cartId, async () => {
    if (await orderIdForCart(container, cartId)) {
      return false
    }
    await service.updateStandingOrderRuns({ id: run.id, completion_attempts: COMPLETIONS_CLOSED })
    try {
      await gateway.refund(required(context.intent, "payment").id, {
        idempotencyKey: `standing-order-refund-${run.id}`,
      })
    } catch (error) {
      if (!isRefusal(error)) {
        throw error
      }
      return true
    }
    await service.updateStandingOrderRuns({ id: run.id, refunded_at: now })
    return false
  })
  return refused ? needsAttention(context, RUN_REASONS.refundRefused) : null
}
