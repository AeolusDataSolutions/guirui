import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Container, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { useOrderStandingOrder } from "../hooks/api/standing-orders"
import { formatDay } from "../lib/standing-order-format"

/** Links an order to the standing order it started, or says which run placed it. */
const OrderStandingOrderWidget = ({ data: order }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const { data } = useOrderStandingOrder(order.id)
  if (!data || (!data.started && !data.placed_by)) {
    return null
  }
  return (
    <Container className="flex flex-col gap-y-2 px-6 py-4">
      <Text size="small" leading="compact" weight="plus">
        Standing order
      </Text>
      {data.started && (
        <Text size="small" leading="compact">
          This order started a standing order.{" "}
          <Link to={`/standing-orders/${data.started.id}`} className="underline">
            Open it
          </Link>{" "}
          ({data.started.status}).
        </Text>
      )}
      {data.placed_by && (
        <Text size="small" leading="compact">
          Placed by the run of {formatDay(data.placed_by.ship_on)} of{" "}
          <Link to={`/standing-orders/${data.placed_by.standing_order_id}`} className="underline">
            its standing order
          </Link>
          .
        </Text>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.after",
})

export default OrderStandingOrderWidget
