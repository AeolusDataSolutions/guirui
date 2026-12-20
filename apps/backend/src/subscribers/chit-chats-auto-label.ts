import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { autoBuyChitChatsLabelWorkflow } from "../workflows/chit-chats/auto-buy-chit-chats-label"

/**
 * Buys a Chit Chats label for a new order when CHIT_CHATS_AUTO_LABEL is on.
 * The workflow reports its own skips and failures; this only guards against
 * anything unexpected, because the order is placed and must stand.
 */
export default async function chitChatsAutoLabelHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  try {
    await autoBuyChitChatsLabelWorkflow(container).run({ input: { order_id: data.id } })
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`[Chit Chats] Automatic label crashed for order ${data.id}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "chit-chats-auto-label" },
}
