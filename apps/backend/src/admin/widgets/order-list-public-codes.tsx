import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Input, Text } from "@medusajs/ui"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { lookupOrderCode, useRecentOrderCodes } from "../hooks/api/order-codes"

/**
 * Displays mapped customer order numbers (GR-XXXXXX -> #display_id) and a
 * quick code lookup bar at the top of the Medusa Admin Orders list page.
 */
const OrderListPublicCodesWidget = () => {
  const { data } = useRecentOrderCodes(20)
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

  const mapped = (data?.order_codes ?? []).filter((row) => row.order_code)

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-y-0.5">
          <Text size="small" leading="compact" weight="plus">
            Customer order numbers
          </Text>
          <Text size="xsmall" className="text-ui-fg-muted">
            Match public GR-XXXXXX codes to internal Medusa order numbers.
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <Input
            size="small"
            className="w-60"
            placeholder="Find by code, e.g. GR-YXVGDQ"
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

      {mapped.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {mapped.map((row) => (
            <button
              key={row.order_id}
              type="button"
              onClick={() => navigate(`/orders/${row.order_id}`)}
              className="cursor-pointer transition-opacity hover:opacity-80"
              title={row.email ? `${row.order_code} — ${row.email}` : row.order_code ?? undefined}
            >
              <Badge size="2xsmall" color="grey" className="font-mono">
                {row.display_id !== null ? `#${row.display_id} · ` : ""}
                {row.order_code}
              </Badge>
            </button>
          ))}
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.list.before",
})

export default OrderListPublicCodesWidget
