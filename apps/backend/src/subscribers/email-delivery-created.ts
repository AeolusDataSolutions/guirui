import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { isEmailDelivery } from "../email/dispatch"
import { sendFulfillmentEmail } from "../email/fulfillment-email"
import { buildDeliveredOrder } from "../utils/lifecycle-payloads"
import { buildWholesaleOrderDelivered } from "../utils/wholesale-events"

/** Emails the buyer when a parcel is marked delivered, by staff or by the Chit Chats check. */
export default async function emailDeliveryCreatedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  const { data } = event
  if (data.no_notification === true) {
    return
  }

  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id, no_notification: data.no_notification }))) return

  await sendFulfillmentEmail(container, data.id, {
    retail: buildDeliveredOrder,
    wholesale: buildWholesaleOrderDelivered,
  })
}

const DELIVERY_EVENT = "guirui.email.delivery-created"

export const config: SubscriberConfig = {
  event: ["delivery.created", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
