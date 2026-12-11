import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Container, Input, Text } from "@medusajs/ui"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { lookupOrderCode, useOrderCode } from "../hooks/api/order-codes"

/**
 * Shows the public order code customers see in their emails and account, so
 * staff can match a customer's message to this order, and finds an order by
 * a code a customer quotes.
 */
const OrderPublicCodeWidget = ({ data: order }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const { data } = useOrderCode(order.id)
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [error, setError] = useState<string | null>(null)

  const find = async () => {
    if (!query.trim()) return
    try {
      const found = await lookupOrderCode(query)
      setError(null)
      navigate(`/orders/${found.order_id}`)
    } catch (e) {
      setError((e as Error)?.message || "Order not found.")
    }
  }

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex flex-col gap-y-1">
        <Text size="small" leading="compact" weight="plus">
          Customer order number
        </Text>
        <Text size="small" leading="compact" className="font-mono" data-testid="order-public-code">
          {data?.order_code ?? "No code yet"}
        </Text>
        <Text size="xsmall" className="text-ui-fg-muted">
          Internal order #{order.display_id}
        </Text>
      </div>
      <div className="flex flex-col gap-y-1">
        <Input
          size="small"
          placeholder="Find by code, e.g. GR-7K3M9Q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void find()
          }}
        />
        {error && (
          <Text size="xsmall" className="text-ui-fg-error">
            {error}
          </Text>
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.before",
})

export default OrderPublicCodeWidget
