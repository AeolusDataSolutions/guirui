import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

const SUBSCRIPTION_MODULE = "subscription"

export type MoveSubscriptionsInput = {
  cartId: string
  fromCustomerId: string | null
  toCustomerId: string
}

type SubscriptionRef = { id: string; customer_id: string }

const customerLink = (subscriptionId: string, customerId: string) => ({
  [SUBSCRIPTION_MODULE]: { subscription_id: subscriptionId },
  [Modules.CUSTOMER]: { customer_id: customerId },
})

/**
 * Subscriptions the reorder plugin created from the order's cart that still
 * belong to the guest record. The plugin lists a customer's subscriptions by
 * its `customer_id` column and also keeps a subscription-customer link, so
 * both are moved. The Stripe customer inside `payment_context` stays as is:
 * it belongs to the payment method, not to the Medusa customer record.
 */
export async function moveSubscriptions(
  container: MedusaContainer,
  { cartId, fromCustomerId, toCustomerId }: MoveSubscriptionsInput,
): Promise<SubscriptionRef[]> {
  if (!fromCustomerId) return []

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "subscription",
    fields: ["id", "customer_id"],
    filters: { cart_id: cartId, customer_id: fromCustomerId },
  })
  const subscriptions = (data ?? []) as SubscriptionRef[]
  if (!subscriptions.length) return []

  await reassign(container, subscriptions, fromCustomerId, toCustomerId)
  return subscriptions
}

async function reassign(
  container: MedusaContainer,
  subscriptions: SubscriptionRef[],
  fromCustomerId: string,
  toCustomerId: string,
) {
  const service = container.resolve(SUBSCRIPTION_MODULE) as {
    updateSubscriptions: (data: { id: string; customer_id: string }[]) => Promise<unknown>
  }
  const link = container.resolve(ContainerRegistrationKeys.LINK)

  await service.updateSubscriptions(
    subscriptions.map(({ id }) => ({ id, customer_id: toCustomerId })),
  )
  await link.dismiss(subscriptions.map(({ id }) => customerLink(id, fromCustomerId)))
  await link.create(subscriptions.map(({ id }) => customerLink(id, toCustomerId)))
}

export const moveSubscriptionsStep = createStep(
  "move-subscriptions",
  async (input: MoveSubscriptionsInput, { container }) => {
    const moved = await moveSubscriptions(container, input)
    return new StepResponse(moved, { moved, input })
  },
  async (state, { container }) => {
    if (!state?.moved.length) return
    await reassign(
      container,
      state.moved,
      state.input.toCustomerId,
      state.input.fromCustomerId as string,
    )
  },
)
