import { Badge, Table, Text } from "@medusajs/ui"
import { useState, type ReactNode } from "react"
import type { ReportEligibleOrder, ReportPendingOrder } from "../../../hooks/api/ambassadors"
import { formatDate, formatMoney, PENDING_REASONS } from "../../../lib/ambassador-format"

const Toggle = ({ label, count, children }: { label: string; count: number; children: ReactNode }) => {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-y-2">
      <button
        type="button"
        aria-expanded={open}
        disabled={count === 0}
        onClick={() => setOpen(!open)}
        className="w-fit text-left text-sm text-ui-fg-interactive disabled:text-ui-fg-muted"
      >
        {open ? "Hide" : "Show"} {label} ({count})
      </button>
      {open ? children : null}
    </div>
  )
}

const orderLabel = (displayId: number | null, id: string) => (displayId ? `#${displayId}` : id)

export const EligibleOrders = ({ orders }: { orders: ReportEligibleOrder[] }) => (
  <Toggle label="eligible orders" count={orders.length}>
    <Table>
      <Table.Header>
        <Table.Row>
          <Table.HeaderCell>Order</Table.HeaderCell>
          <Table.HeaderCell>Delivered</Table.HeaderCell>
          <Table.HeaderCell>Net</Table.HeaderCell>
          <Table.HeaderCell>Refunded</Table.HeaderCell>
          <Table.HeaderCell>Commission</Table.HeaderCell>
          <Table.HeaderCell>Month</Table.HeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {orders.map((order) => (
          <Table.Row key={order.order_id}>
            <Table.Cell>{orderLabel(order.display_id, order.order_id)}</Table.Cell>
            <Table.Cell>
              {formatDate(order.delivered_at)}
              {order.delivered_at_source === "estimated_from_shipped_at" ? (
                <Badge size="2xsmall" color="orange" className="ml-2">estimated from ship date</Badge>
              ) : null}
            </Table.Cell>
            <Table.Cell>{formatMoney(order.net, order.currency_code)}</Table.Cell>
            <Table.Cell>{formatMoney(order.refunded, order.currency_code)}</Table.Cell>
            <Table.Cell>{formatMoney(order.commission, order.currency_code)}</Table.Cell>
            <Table.Cell>
              {order.eligible_in_period ? <Badge size="2xsmall" color="green">in this month</Badge> : null}
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  </Toggle>
)

export const PendingOrders = ({ orders }: { orders: ReportPendingOrder[] }) => (
  <Toggle label="pending orders" count={orders.length}>
    <Table>
      <Table.Header>
        <Table.Row>
          <Table.HeaderCell>Order</Table.HeaderCell>
          <Table.HeaderCell>Reason</Table.HeaderCell>
          <Table.HeaderCell>Window closes</Table.HeaderCell>
          <Table.HeaderCell>Net</Table.HeaderCell>
          <Table.HeaderCell>Projected commission</Table.HeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {orders.map((order) => (
          <Table.Row key={order.order_id}>
            <Table.Cell>{orderLabel(order.display_id, order.order_id)}</Table.Cell>
            <Table.Cell>
              <Text size="small" leading="compact">{PENDING_REASONS[order.reason] ?? order.reason}</Text>
            </Table.Cell>
            <Table.Cell>
              {formatDate(order.return_window_closes_at)}
              {order.delivered_at_source === "estimated_from_shipped_at" ? (
                <Badge size="2xsmall" color="orange" className="ml-2">estimated</Badge>
              ) : null}
            </Table.Cell>
            <Table.Cell>{formatMoney(order.net, order.currency_code)}</Table.Cell>
            <Table.Cell>{formatMoney(order.projected_commission, order.currency_code)}</Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  </Toggle>
)
