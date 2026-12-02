import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Select, Table, Text } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { useStandingOrders, type StandingOrderStatus } from "../../hooks/api/standing-orders"
import { cadenceLabel, formatDay, orderColor, runColor, statusLabel } from "../../lib/standing-order-format"

const pageSize = 50
const statusLabels = {
  all: "All statuses",
  active: "Active",
  paused: "Paused",
  canceled: "Canceled",
} as const satisfies Record<StandingOrderStatus | "all", string>

const StandingOrders = () => {
  const [status, setStatus] = useState<StandingOrderStatus | "all">("all")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(0)
  const { data, isPending, error } = useStandingOrders({
    status: status === "all" ? undefined : status,
    q: search.trim() || undefined,
    limit: pageSize,
    offset: page * pageSize,
  })
  const hasNextPage = Boolean(data && (page + 1) * pageSize < data.count)

  return (
    <Container className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Heading>Standing orders</Heading>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            size="small"
            aria-label="Search by business or buyer email"
            placeholder="Business or buyer email"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
            }}
          />
          <Select
            value={status}
            onValueChange={(value: StandingOrderStatus | "all") => {
              setStatus(value)
              setPage(0)
            }}
          >
            <Select.Trigger aria-label="Filter by status" className="w-40">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {Object.entries(statusLabels).map(([value, label]) => (
                <Select.Item key={value} value={value}>
                  {label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
      </div>
      {isPending && (
        <Text className="px-6 py-4" role="status">
          Loading standing orders…
        </Text>
      )}
      {error && (
        <Text className="px-6 py-4 text-ui-fg-error" role="alert">
          {error.message}
        </Text>
      )}
      {data && (
        <>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Business</Table.HeaderCell>
                <Table.HeaderCell>Buyer</Table.HeaderCell>
                <Table.HeaderCell>Next ship date</Table.HeaderCell>
                <Table.HeaderCell>Cadence</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Last run</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.standing_orders.map((order) => (
                <Table.Row key={order.id}>
                  <Table.Cell>
                    <Link to={`/standing-orders/${order.id}`} className="hover:underline">
                      {order.company.name ?? order.company.id}
                    </Link>
                  </Table.Cell>
                  <Table.Cell>{order.customer.email ?? "—"}</Table.Cell>
                  <Table.Cell>{formatDay(order.next_ship_on)}</Table.Cell>
                  <Table.Cell>{cadenceLabel(order.cadence_weeks)}</Table.Cell>
                  <Table.Cell>
                    <Badge size="small" color={orderColor(order.status)} className="capitalize">
                      {order.status}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    {order.last_run ? (
                      <Badge size="small" color={runColor(order.last_run.status)} className="capitalize">
                        {statusLabel(order.last_run.status)}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          {data.standing_orders.length === 0 && (
            <Text className="px-6 py-4 text-ui-fg-subtle">
              {page > 0 ? "No standing orders on this page." : "No standing orders found."}
            </Text>
          )}
          {(page > 0 || hasNextPage) && (
            <div className="flex items-center justify-end gap-2 border-t px-6 py-3">
              <Button size="small" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Text size="small">Page {page + 1}</Text>
              <Button size="small" variant="secondary" disabled={!hasNextPage} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Standing orders",
  icon: ArrowPath,
})

export default StandingOrders
