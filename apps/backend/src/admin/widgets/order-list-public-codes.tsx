import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Input, Text } from "@medusajs/ui"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { lookupOrderCode } from "../hooks/api/order-codes"

/**
 * Compact lookup bar at the top of the Medusa Admin Orders list so staff can
 * jump directly to an order by the customer-facing GR-XXXXXX code.
 */
const OrderListPublicCodesWidget = () => {
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)

  const find = async () => {
    const trimmed = query.trim()
    if (!trimmed) return
    setSearching(true)
    try {
      const found = await lookupOrderCode(trimmed)
      setError(null)
      navigate(`/orders/${found.order_id}`)
    } catch (e) {
      setError((e as Error)?.message || "Order not found.")
    } finally {
      setSearching(false)
    }
  }

  return (
    <Container className="flex flex-col gap-y-2 px-6 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text size="small" leading="compact" weight="plus">
          Find order by customer code
        </Text>
        <div className="flex items-center gap-2">
          <Input
            size="small"
            className="w-64"
            placeholder="e.g. GR-YXVGDQ"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void find()
            }}
          />
          <Button
            size="small"
            variant="secondary"
            isLoading={searching}
            onClick={() => void find()}
          >
            Find
          </Button>
        </div>
      </div>
      {error && (
        <Text size="xsmall" className="text-ui-fg-error">
          {error}
        </Text>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.list.before",
})

export default OrderListPublicCodesWidget
