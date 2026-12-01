import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type {
  StandingOrder,
  StandingOrderItem,
  StandingOrderRun,
} from "../../modules/standing-order/models"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { todayIn } from "../../utils/standing-order/dates"
import { gatewayFor, type RunGateway } from "../../utils/standing-order/run-gateway"
import { isFinished } from "../../utils/standing-order/run-status"
import type { Intent, StripeDeps } from "../../utils/standing-order/stripe-intents"
import { orderIdForCart } from "./cart-order"
import { whileCartLocked } from "./run-lock"

export type RunDeps = {
  stripe: StripeDeps
  env: Record<string, string | undefined>
}

export type Run = InferTypeOf<typeof StandingOrderRun>
export type Order = InferTypeOf<typeof StandingOrder> & {
  items: InferTypeOf<typeof StandingOrderItem>[]
}

export type RunCustomer = {
  companyStatus: string | null
  spendingLimit: number | null
  /** The customer's id at Stripe. */
  accountHolderId: string | null
}

export type RunCartView = {
  id: string
  total: number
  createdAt: Date
  items: { variant_id: string; quantity: number }[]
  shippingAddress: Record<string, unknown> | null
  paymentCollectionId: string | null
  sessions: { id: string; data?: unknown }[]
}

/** Everything read about a run, fresh for each step. */
export type RunContext = {
  container: MedusaContainer
  service: StandingOrderModuleService
  deps: RunDeps
  now: Date
  today: string
  run: Run
  order: Order
  customer: RunCustomer
  cart: RunCartView | null
  orderId: string | null
  gateway: RunGateway | null
  intent: Intent | null
}

/** Run deps for production: Node's fetch and the backend's Stripe key. */
export const defaultDeps = (): RunDeps => ({
  stripe: { fetch, apiKey: process.env.STRIPE_API_KEY },
  env: process.env,
})

async function loadCustomer(container: MedusaContainer, order: Order): Promise<RunCustomer> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: [
      "id",
      "employee.spending_limit",
      "employee.company.id",
      "employee.company.status",
      "account_holders.*",
    ],
    filters: { id: order.customer_id },
  })
  const company = customer?.employee?.company
  const holders = (customer?.account_holders ?? []) as {
    provider_id?: string
    external_id?: string
    data?: { id?: string }
  }[]
  const holder = holders.find((one) => one?.provider_id === order.provider_id)
  return {
    // The gate reads the buyer's current company, so one who left does not count.
    companyStatus: company?.id === order.company_id ? (company?.status ?? null) : null,
    spendingLimit: Number(customer?.employee?.spending_limit) || null,
    accountHolderId: holder?.data?.id ?? holder?.external_id ?? null,
  }
}

async function loadCart(container: MedusaContainer, cartId: string): Promise<RunCartView | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "total",
      "created_at",
      "items.variant_id",
      "items.quantity",
      "shipping_address.*",
      "payment_collection.id",
      "payment_collection.payment_sessions.id",
      "payment_collection.payment_sessions.data",
    ],
    filters: { id: cartId },
  })
  const cart = data[0] as any
  return cart
    ? {
        id: cart.id,
        total: Number(cart.total),
        createdAt: new Date(cart.created_at),
        items: (cart.items ?? []).map(({ variant_id, quantity }) => ({
          variant_id,
          quantity: Number(quantity),
        })),
        shippingAddress: cart.shipping_address ?? null,
        paymentCollectionId: cart.payment_collection?.id ?? null,
        sessions: cart.payment_collection?.payment_sessions ?? [],
      }
    : null
}

/**
 * The run's payment id. A process that died after the payment was created and
 * before its id was stored left it on the cart's payment session: it is stored
 * now, so no second payment is ever created.
 */
async function recoverIntentId(
  service: StandingOrderModuleService,
  run: Run,
  cart: RunCartView | null,
  gateway: RunGateway,
): Promise<string | null> {
  if (run.payment_intent_id) {
    return run.payment_intent_id
  }
  for (const session of cart?.sessions ?? []) {
    const intentId = gateway.intentIdOf(session)
    if (intentId) {
      await service.updateStandingOrderRuns({
        id: run.id,
        payment_session_id: session.id,
        payment_intent_id: intentId,
      })
      return intentId
    }
  }
  return null
}

/** Reads a run and all that decides its next step. Null when it has ended. */
export async function loadRun(
  container: MedusaContainer,
  runId: string,
  now: Date,
  deps: RunDeps,
): Promise<RunContext | null> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const run = (await service.retrieveStandingOrderRun(runId)) as unknown as Run
  if (isFinished(run.status)) {
    return null
  }
  const order = (await service.retrieveStandingOrder(run.standing_order_id, {
    relations: ["items"],
  })) as unknown as Order

  const customer = await loadCustomer(container, order)
  const cart = run.cart_id ? await loadCart(container, run.cart_id) : null
  const cartId = run.cart_id
  const orderId = cartId
    ? await whileCartLocked(container, cartId, () => orderIdForCart(container, cartId))
    : null
  const gateway = gatewayFor(order.provider_id, {
    stripe: deps.stripe,
    env: deps.env,
    refunded: run.refunded_at !== null,
  })
  // With an order there is nothing left to pay, so Stripe is not asked.
  const intentId = gateway && !orderId ? await recoverIntentId(service, run, cart, gateway) : null
  const intent = gateway && intentId ? await gateway.retrieve(intentId) : null

  return {
    container,
    service,
    deps,
    now,
    today: todayIn(now),
    run,
    order,
    customer,
    cart,
    orderId,
    gateway,
    intent,
  }
}
