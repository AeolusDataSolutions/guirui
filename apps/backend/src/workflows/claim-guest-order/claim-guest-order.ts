import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { updateOrdersStep } from "@medusajs/medusa/core-flows"
import { moveSubscriptionsStep } from "./move-subscriptions"
import { planClaimGuestOrder, type ClaimRejection } from "./plan"

export type ClaimGuestOrderInput = {
  order_id: string
  cart_id: string
  customer_id: string
}

export type ClaimGuestOrderResult = {
  order_id: string
  claimed: boolean
}

const REJECTIONS: Record<ClaimRejection, () => MedusaError> = {
  "not-found": () => new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found"),
  "email-mismatch": () =>
    new MedusaError(
      MedusaError.Types.FORBIDDEN,
      "This order was placed with a different email address.",
    ),
  "registered-owner": () =>
    new MedusaError(MedusaError.Types.CONFLICT, "This order already belongs to an account."),
  expired: () =>
    new MedusaError(
      MedusaError.Types.FORBIDDEN,
      "This order can no longer be linked to an account.",
    ),
}

type OrderRow = {
  id: string
  email?: string | null
  customer_id?: string | null
  created_at: string | Date
  cart?: { id: string } | null
}

export async function loadClaimContext(
  container: MedusaContainer,
  input: ClaimGuestOrderInput,
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "email"],
    filters: { id: input.customer_id },
  })
  const claimant = customers[0] as { id: string; email?: string | null } | undefined
  if (!claimant?.email) throw REJECTIONS["not-found"]()

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "email", "customer_id", "created_at", "cart.id"],
    filters: { id: input.order_id },
  })
  const order = (orders[0] as OrderRow | undefined) ?? null

  let owner: { id: string; hasAccount: boolean } | null = null
  if (order?.customer_id) {
    const { data } = await query.graph({
      entity: "customer",
      fields: ["id", "has_account"],
      filters: { id: order.customer_id },
    })
    const row = data[0] as { id: string; has_account?: boolean } | undefined
    owner = row ? { id: row.id, hasAccount: Boolean(row.has_account) } : null
  }

  const plan = planClaimGuestOrder({
    now: new Date(),
    claimantId: claimant.id,
    claimantEmail: claimant.email,
    claimedCartId: input.cart_id,
    order: order && {
      id: order.id,
      email: order.email,
      customerId: order.customer_id,
      cartId: order.cart?.id ?? null,
      createdAt: new Date(order.created_at),
    },
    owner,
  })

  if (plan.action === "reject") throw REJECTIONS[plan.reason]()
  return plan
}

const claimGuestOrderCheckStep = createStep(
  "claim-guest-order-check",
  async (input: ClaimGuestOrderInput, { container }) =>
    new StepResponse(await loadClaimContext(container, input)),
)

/**
 * Moves the order a shopper just placed as a guest onto the account they
 * registered right afterwards, together with any subscription that order
 * started. Uses the core update-orders step (it restores the previous owner
 * if a later step fails), because Medusa's own transfer workflows either
 * need an emailed token or only target guest customers.
 */
export const claimGuestOrderWorkflow = createWorkflow(
  "claim-guest-order",
  function (input: ClaimGuestOrderInput) {
    const plan = claimGuestOrderCheckStep(input)

    const claimed = when({ plan }, ({ plan }) => plan.action === "claim").then(
      () => {
        const update = transform({ input }, ({ input }) => ({
          selector: { id: input.order_id },
          update: { customer_id: input.customer_id },
        }))
        updateOrdersStep(update)

        const move = transform({ input, plan }, ({ input, plan }) => ({
          cartId: input.cart_id,
          fromCustomerId:
            plan.action === "claim" ? plan.fromCustomerId : null,
          toCustomerId: input.customer_id,
        }))
        return moveSubscriptionsStep(move)
      },
    )

    const result = transform({ input, plan, claimed }, ({ input, plan }) => ({
      order_id: input.order_id,
      claimed: plan.action === "claim",
    }))

    return new WorkflowResponse(result)
  },
)
