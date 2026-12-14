import type { EmailEventPayload } from "../email/payload"
import { formatOrderNumber } from "../modules/order-code/utils/format"
import { storefrontUrl } from "./order-links"

export type OrderTransferEmailInput = {
  order: {
    id: string
    display_id?: number | string | null
    order_code?: { code?: string | null } | null
    email?: string | null
    shipping_address?: { country_code?: string | null } | null
  }
  /** The one-time token Medusa stored on the transfer request. */
  token: string
  orderChangeId: string
}

/**
 * The confirmation email for an order transfer request. It goes to the email on
 * the order, with a link to the storefront page that accepts or declines the
 * transfer. Returns null when there is nobody to email or no token to link.
 */
export function buildOrderTransferRequested(
  input: OrderTransferEmailInput,
): EmailEventPayload | null {
  const email = input.order.email?.trim()
  if (!email || !input.token) return null

  return {
    metricName: "Order Transfer Requested",
    profile: { email },
    properties: {
      OrderId: input.order.id,
      OrderNumber: formatOrderNumber(input.order),
      ConfirmURL: storefrontUrl(
        `/order/${encodeURIComponent(input.order.id)}/transfer/${encodeURIComponent(input.token)}`,
        input.order.shipping_address?.country_code,
      ),
    },
    uniqueId: `order-transfer-${input.orderChangeId}`,
  }
}
