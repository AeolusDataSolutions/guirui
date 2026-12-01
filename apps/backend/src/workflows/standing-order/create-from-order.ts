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
} from "../../utils/standing-order/event-names"
import {
  planStandingOrder,
  type OrderFacts,
  type StandingOrderPlan,
} from "../../utils/standing-order/plan-from-order"
import type { StripeDeps } from "../../utils/standing-order/stripe-intents"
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

/** What to create for the order, with its card checked, or null. */
async function planFor(
  container: MedusaContainer,
  orderId: string,
  stripe: StripeDeps,
): Promise<StandingOrderPlan | null> {
  const order = await loadOrder(container, orderId)
  const plan =
    order &&
    (await planStandingOrder(order, process.env, (variantIds) =>
      priceBreaksFor(container, {
        customerId: order.customer_id as string,
        regionId: order.region_id as string,
        currencyCode: order.currency_code,
        variantIds,
      }),
    ))
  if (!plan) {
    return null
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  return verifyCard(plan, stripe, (message) =>
    logger.warn(`[Standing order] Order ${orderId}: ${message}`),
  )
}

/**
 * Creates the standing order a buyer asked for on the cart of a placed order,
 * and returns its id. Returns null, creating nothing, when the order does not
 * qualify or already started one, so replaying `order.placed` is harmless.
 *
 * Two handlers for the same order run one after the other under a lock; the
 * unique index on `source_order_id` is the last guard if the lock is missing.
 * The `Started` event goes out only after the writes succeed.
 */
export async function createStandingOrderFromOrder(
  container: MedusaContainer,
  orderId: string,
  stripe: StripeDeps = { fetch, apiKey: process.env.STRIPE_API_KEY },
): Promise<string | null> {
  const locking = container.resolve(Modules.LOCKING)
  const id = await locking.execute(
    `standing-order-create-${orderId}`,
    async () => {
      if (await standingOrderIdFor(container, orderId)) {
        return null
      }
      const plan = await planFor(container, orderId, stripe)
      if (!plan) {
        return null
      }

      try {
        const { result } = await createStandingOrderWorkflow(container).run({
          input: plan,
          throwOnError: true,
        })
        return result.id
      } catch (error) {
        // Lost a race with another handler that had no lock: its row stands.
        if (await standingOrderIdFor(container, orderId)) {
          return null
        }
        throw error
      }
    },
    { timeout: LOCK_TIMEOUT_SECONDS },
  )

  if (id) {
    const data: StandingOrderEventData = { id }
    await container
      .resolve(Modules.EVENT_BUS)
      .emit({ name: StandingOrderEvents.Started, data })
  }
  return id
}
