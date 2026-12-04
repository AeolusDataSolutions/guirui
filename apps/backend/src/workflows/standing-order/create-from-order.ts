import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import {
  StandingOrderEvents,
  type StandingOrderEventData,
  type StandingOrderNotStartedData,
} from "../../utils/standing-order/event-names"
import {
  NOT_STARTED_REASONS,
  planStandingOrder,
  repeatChoiceOf,
  type NotStartedReason,
  type OrderFacts,
  type PlanResult,
  type StandingOrderPlan,
} from "../../utils/standing-order/plan-from-order"
import { isEnabled } from "../../utils/standing-order/pricing"
import type { StripeDeps } from "../../utils/standing-order/stripe-intents"
import { CANADA_STRIPE_CARD_PROVIDER } from "../../scripts/payment-providers"
import { verifyCard } from "../../utils/standing-order/verify-card"
import { priceBreaksFor } from "../../utils/wholesale-price-breaks-query"

/** Seconds a second handler for the same order waits for the first. */
const LOCK_TIMEOUT_SECONDS = 30

const ORDER_FIELDS = [
  "id",
  "created_at",
  "customer_id",
  "region_id",
  "currency_code",
  "sales_channel.id",
  "sales_channel.metadata",
  "customer.employee.company.id",
  "customer.employee.company.status",
  "shipping_address.*",
  "items.variant_id",
  "items.quantity",
  "items.product.metadata",
  "cart.id",
  "cart.metadata",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.data",
]

const createStandingOrderStep = createStep(
  "create-standing-order",
  async (plan: StandingOrderPlan, { container }) => {
    const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
    // One call, one transaction: the standing order, its items and its first
    // run exist together or not at all.
    const created = await service.createStandingOrders(plan as never)
    return new StepResponse({ id: created.id }, created.id)
  },
  async (id, { container }) => {
    if (id) {
      const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
      await service.deleteStandingOrders(id)
    }
  },
)

export const createStandingOrderWorkflow = createWorkflow(
  "create-standing-order",
  (input: StandingOrderPlan) => new WorkflowResponse(createStandingOrderStep(input)),
)

async function loadOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<OrderFacts | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({ entity: "order", fields: ORDER_FIELDS, filters: { id: orderId } })
  return order as unknown as OrderFacts | undefined
}

async function standingOrderIdFor(
  container: MedusaContainer,
  orderId: string,
): Promise<string | null> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const [existing] = await service.listStandingOrders(
    { source_order_id: orderId },
    { select: ["id"], take: 1 },
  )
  return existing?.id ?? null
}

/** What to create for the order, with its card checked, or why nothing is. */
async function planFor(
  container: MedusaContainer,
  orderId: string,
  stripe?: StripeDeps,
): Promise<PlanResult> {
  const order = await loadOrder(container, orderId)
  if (!order) {
    return { plan: null, reason: null }
  }
  const planned = await planStandingOrder(order, process.env, (variantIds) =>
    priceBreaksFor(container, {
      customerId: order.customer_id as string,
      regionId: order.region_id as string,
      currencyCode: order.currency_code,
      variantIds,
    }),
  )
  if (!planned.plan) {
    return planned
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const account = stripe ?? {
    fetch,
    apiKey: planned.plan.provider_id === CANADA_STRIPE_CARD_PROVIDER
      ? process.env.STRIPE_CA_API_KEY
      : process.env.STRIPE_API_KEY,
  }
  const plan = await verifyCard(planned.plan, account, (message) =>
    logger.warn(`[Standing order] Order ${orderId}: ${message}`),
  )
  return plan ? { plan, reason: null } : { plan: null, reason: NOT_STARTED_REASONS.notCard }
}

/**
 * Whether the cart the order was placed from holds a valid choice, read alone:
 * one cheap query, for when the switch is off. False for an order a run placed.
 */
async function hasRepeatChoice(container: MedusaContainer, orderId: string): Promise<boolean> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({ entity: "order", fields: ["id", "cart.metadata"], filters: { id: orderId } })
  return Boolean(order && repeatChoiceOf((order as unknown as OrderFacts).cart))
}

/**
 * Tells the owner that a cart's choice started nothing: a warning with ids only,
 * and the `NotStarted` event. Its notice is keyed by the order, so it is sent
 * once however often `order.placed` is replayed.
 */
async function reportNotStarted(
  container: MedusaContainer,
  orderId: string,
  reason: NotStartedReason,
): Promise<void> {
  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .warn(`[Standing order] Order ${orderId} asked for a standing order; none was started (${reason}).`)
  const data: StandingOrderNotStartedData = { order_id: orderId, reason }
  await container.resolve(Modules.EVENT_BUS).emit({ name: StandingOrderEvents.NotStarted, data })
}

/**
 * Creates the standing order a buyer asked for on the cart of a placed order,
 * and returns its id. Returns null, creating nothing, when the order does not
 * qualify or already started one, so replaying `order.placed` is harmless.
 *
 * Two handlers for the same order run one after the other under a lock; the
 * unique index on `source_order_id` is the last guard if the lock is missing.
 * The `Started` event goes out only after the writes succeed.
 *
 * When the cart held a valid choice and nothing is started (the switch is off,
 * no saved card, not a card, the company not approved, nothing repeatable), the
 * owner is told (see `reportNotStarted`). With the switch off nothing else is
 * read and no lock is taken.
 */
export async function createStandingOrderFromOrder(
  container: MedusaContainer,
  orderId: string,
  stripe?: StripeDeps,
): Promise<string | null> {
  if (!isEnabled(process.env)) {
    if ((await hasRepeatChoice(container, orderId)) && !(await standingOrderIdFor(container, orderId))) {
      await reportNotStarted(container, orderId, NOT_STARTED_REASONS.off)
    }
    return null
  }
  const locking = container.resolve(Modules.LOCKING)
  const { id, notStarted } = await locking.execute(
    `standing-order-create-${orderId}`,
    async (): Promise<{ id: string | null; notStarted: NotStartedReason | null }> => {
      if (await standingOrderIdFor(container, orderId)) {
        return { id: null, notStarted: null }
      }
      const { plan, reason } = await planFor(container, orderId, stripe)
      if (!plan) {
        return { id: null, notStarted: reason }
      }

      try {
        const { result } = await createStandingOrderWorkflow(container).run({
          input: plan,
          throwOnError: true,
        })
        return { id: result.id, notStarted: null }
      } catch (error) {
        // Lost a race with another handler that had no lock: its row stands.
        if (await standingOrderIdFor(container, orderId)) {
          return { id: null, notStarted: null }
        }
        throw error
      }
    },
    { timeout: LOCK_TIMEOUT_SECONDS },
  )

  if (notStarted) {
    await reportNotStarted(container, orderId, notStarted)
  }
  if (id) {
    const data: StandingOrderEventData = { id }
    await container
      .resolve(Modules.EVENT_BUS)
      .emit({ name: StandingOrderEvents.Started, data })
  }
  return id
}
