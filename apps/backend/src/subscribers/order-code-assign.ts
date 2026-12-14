import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { assignOrderCode } from "../workflows/order-code/ensure-order-code-workflow"

/**
 * Safety net: any order that reaches the store without a public code gets one
 * here (checkout normally has it already, from the order read paths). Covers
 * subscription renewals, draft and admin orders and wholesale orders. A failure
 * is logged and not rethrown: the order is already placed and must stand.
 */
export default async function orderCodeAssignHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  try {
    await assignOrderCode(container, data.id)
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Order code] Could not assign a code to ${data.id}: ${(error as Error)?.message ?? error}`)
  }
}

export const config: SubscriberConfig = {
  event: ["order.placed", "order.created"],
  context: { subscriberId: "order-code-assign" },
}
