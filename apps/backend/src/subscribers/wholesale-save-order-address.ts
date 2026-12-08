import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createCustomerAddressesWorkflow } from "@medusajs/medusa/core-flows"
import {
  buildCustomerAddressFromOrder,
  type OrderShippingAddressFields,
} from "../utils/order-shipping-address"
import { isWholesaleOrder } from "../utils/wholesale"

/**
 * Automatically saves the shipping address from a completed wholesale checkout
 * to the customer's saved address book when it is not already present.
 * Failures are logged and never rethrown so order placement is never blocked.
 */
export default async function wholesaleSaveOrderAddressHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "customer_id",
        "sales_channel.id",
        "sales_channel.metadata",
        "shipping_address.*",
        "customer.id",
        "customer.addresses.*",
      ],
      filters: { id: data.id },
    })

    if (!isWholesaleOrder(order) || !order?.customer_id || !order.shipping_address) {
      return
    }

    const existingAddresses = (
      (order.customer?.addresses ?? []) as (OrderShippingAddressFields | null)[]
    ).filter((address): address is OrderShippingAddressFields => Boolean(address))

    const addressDto = buildCustomerAddressFromOrder({
      customerId: order.customer_id,
      shippingAddress: order.shipping_address as OrderShippingAddressFields,
      existingAddresses,
    })

    if (!addressDto) {
      return
    }

    await createCustomerAddressesWorkflow(container).run({
      input: { addresses: [addressDto] },
    })

    logger.info(
      `[Wholesale] Saved checkout shipping address for customer ${order.customer_id} from order ${order.id}`,
    )
  } catch (error) {
    logger.warn(
      `[Wholesale] Could not save checkout shipping address for order ${data.id}: ${(error as Error)?.message ?? error}`,
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "guirui.wholesale.save-order-address" },
}
