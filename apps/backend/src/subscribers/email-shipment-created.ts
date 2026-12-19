import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { isEmailDelivery } from "../email/dispatch"
import { sendFulfillmentEmail } from "../email/fulfillment-email"
import { buildShippedOrder } from "../utils/lifecycle-payloads"
import { buildWholesaleOrderShipped } from "../utils/wholesale-events"

/** Emails tracking when an order ships. */
export default async function emailShipmentCreatedHandler({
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
    retail: buildShippedOrder,
    wholesale: buildWholesaleOrderShipped,
  })
}

const DELIVERY_EVENT = "guirui.email.shipment-created"

export const config: SubscriberConfig = {
  event: ["shipment.created", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
