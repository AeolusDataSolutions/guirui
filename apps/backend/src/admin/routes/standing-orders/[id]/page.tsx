import { Badge, Button, Container, Heading, Prompt, Table, Text } from "@medusajs/ui"
import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import {
  useRetryRun,
  useStandingOrder,
  useStandingOrderAction,
  type StandingOrderDetail,
  type StandingOrderRun,
} from "../../../hooks/api/standing-orders"
import {
  cadenceLabel,
  formatDay,
  formatMoney,
  orderColor,
  runColor,
  statusLabel,
} from "../../../lib/standing-order-format"

const DAYS = { 1: "Monday", 2: "Tuesday", 3: "Wednesday" } as const

const Actions = ({ order }: { order: StandingOrderDetail }) => {
  const action = useStandingOrderAction(order.id)
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        {order.can.pause && (
          <Button size="small" variant="secondary" isLoading={action.isPending} onClick={() => action.mutate("pause")}>
            Pause
          </Button>
        )}
        {order.can.resume && (
          <Button size="small" variant="secondary" isLoading={action.isPending} onClick={() => action.mutate("resume")}>
            Resume
          </Button>
        )}
        {order.can.cancel && (
          <Prompt>
            <Prompt.Trigger asChild>
              <Button size="small" variant="danger">
                Cancel
              </Button>
            </Prompt.Trigger>
            <Prompt.Content>
              <Prompt.Header>
                <Prompt.Title>Cancel this standing order?</Prompt.Title>
                <Prompt.Description>
                  Upcoming shipments are skipped and none is planned after them. The buyer is told. This cannot be
                  undone.
                </Prompt.Description>
              </Prompt.Header>
              <Prompt.Footer>
                <Prompt.Cancel>Keep it</Prompt.Cancel>
                <Prompt.Action onClick={() => action.mutate("cancel")}>Cancel standing order</Prompt.Action>
              </Prompt.Footer>
            </Prompt.Content>
          </Prompt>
        )}
      </div>
      {action.error && (
        <Text size="small" className="text-ui-fg-error" role="alert">
          {action.error.message}
        </Text>
      )}
    </div>
  )
}

const RunRow = ({
  run,
  currency,
  retrying,
  onRetry,
}: {
  run: StandingOrderRun
  currency: string
  retrying: boolean
  onRetry: (runId: string) => void
}) => (
  <Table.Row>
    <Table.Cell>{formatDay(run.ship_on)}</Table.Cell>
    <Table.Cell>
      <Badge size="small" color={runColor(run.status)} className="capitalize">
        {statusLabel(run.status)}
      </Badge>
    </Table.Cell>
    <Table.Cell>{formatMoney(run.told_amount, currency)}</Table.Cell>
    <Table.Cell>{run.order_id ?? "—"}</Table.Cell>
    <Table.Cell className="max-w-xs whitespace-pre-wrap break-words">
      {run.last_error ?? "—"}
      {run.payment_intent_id && (
        <Text size="xsmall" className="text-ui-fg-subtle">
          Payment {run.payment_intent_id}
        </Text>
      )}
    </Table.Cell>
    <Table.Cell>
      {run.retryable && (
        <Button size="small" variant="secondary" isLoading={retrying} onClick={() => onRetry(run.id)}>
          Try again
        </Button>
      )}
    </Table.Cell>
  </Table.Row>
)

const StandingOrderDetails = () => {
  const { id } = useParams()
  const { data, isPending, error } = useStandingOrder(id!)
  const retry = useRetryRun(id!)
  const [retried, setRetried] = useState<string | null>(null)

  if (isPending) {
    return <Text role="status">Loading standing order…</Text>
  }
  if (error) {
    return <Text role="alert">{error.message}</Text>
  }
  const order = data.standing_order
  const summary = [
    ["Buyer", order.customer.email],
    ["Next ship date", formatDay(order.next_ship_on)],
    ["Cadence", `${cadenceLabel(order.cadence_weeks)}, on ${DAYS[order.ship_day as 1 | 2 | 3] ?? order.ship_day}`],
    ["Card", order.card ? `${order.card.brand ?? "Card"} ending ${order.card.last4}` : "None"],
    ["Paused because", order.paused_reason],
    ["Started from order", order.source_order_id],
  ]

  return (
    <div className="flex flex-col gap-4">
      <Container className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
          <div className="flex items-center gap-2">
            <Heading>
              <Link to={`/companies/${order.company.id}`} className="hover:underline">
                {order.company.name ?? order.company.id}
              </Link>
            </Heading>
            <Badge size="small" color={orderColor(order.status)} className="capitalize">
              {order.status}
            </Badge>
          </div>
          <Actions order={order} />
        </div>
        <Table>
          <Table.Body>
            {summary.map(([label, value]) => (
              <Table.Row key={label}>
                <Table.Cell className="w-52 font-medium">{label}</Table.Cell>
                <Table.Cell>{value || "—"}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Container>

      <Container className="overflow-hidden p-0">
        <Heading level="h2" className="border-b px-6 py-4">
          Items
        </Heading>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Product</Table.HeaderCell>
              <Table.HeaderCell>Quantity</Table.HeaderCell>
              <Table.HeaderCell>Held price</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {order.items.map((item) => (
              <Table.Row key={item.variant_id}>
                <Table.Cell>
                  {[item.product_title, item.variant_title].filter(Boolean).join(" · ") || item.variant_id}
                </Table.Cell>
                <Table.Cell>{item.quantity}</Table.Cell>
                <Table.Cell>
                  {item.held_amount === null
                    ? "—"
                    : `${formatMoney(item.held_amount, order.currency_code)} until ${formatDay(item.held_until)}`}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Container>

      <Container className="overflow-hidden p-0">
        <Heading level="h2" className="border-b px-6 py-4">
          Runs
        </Heading>
        {retry.error && (
          <Text className="border-b px-6 py-3 text-ui-fg-error" role="alert">
            {retry.error.message}
          </Text>
        )}
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Ship date</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Told amount</Table.HeaderCell>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell>Reason or error</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {order.runs.map((run) => (
              <RunRow
                key={run.id}
                run={run}
                currency={order.currency_code}
                retrying={retry.isPending && retried === run.id}
                onRetry={(runId) => {
                  setRetried(runId)
                  retry.mutate(runId)
                }}
              />
            ))}
          </Table.Body>
        </Table>
      </Container>
    </div>
  )
}

export default StandingOrderDetails
