import { Badge, Button, Heading, Table, Text } from "@medusajs/ui"
import { useState } from "react"
import { useAmbassadors, type Ambassador, type AmbassadorStatus } from "../../../hooks/api/ambassadors"
import { formatDate } from "../../../lib/ambassador-format"
import { AmbassadorDrawer } from "./ambassador-drawer"
import { AmbassadorFormModalHost } from "./ambassador-form-modal"
import { StatusFilter } from "../../../components/common/status-filter"

const STATUSES = ["active", "ended"] as const satisfies readonly AmbassadorStatus[]

export const AmbassadorsTab = () => {
  const [status, setStatus] = useState<AmbassadorStatus | "all">("all")
  const [adding, setAdding] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const { data, isPending, error } = useAmbassadors(status === "all" ? undefined : status)
  const selected: Ambassador | null =
    data?.ambassadors.find((ambassador) => ambassador.id === selectedId) ?? null

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Heading level="h2">Ambassadors</Heading>
        <div className="flex items-center gap-2">
          <StatusFilter<AmbassadorStatus> value={status} options={STATUSES} onChange={setStatus} label="Filter by status" />
          <Button size="small" onClick={() => setAdding(true)}>
            Add ambassador
          </Button>
        </div>
      </div>
      {isPending ? (
        <Text className="px-6 py-4" role="status">Loading ambassadors...</Text>
      ) : null}
      {error ? (
        <Text className="px-6 py-4 text-ui-fg-error" role="alert">{error.message}</Text>
      ) : null}
      {data && data.ambassadors.length === 0 ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">No ambassadors yet.</Text>
      ) : null}
      {data && data.ambassadors.length > 0 ? (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Name</Table.HeaderCell>
              <Table.HeaderCell>Country</Table.HeaderCell>
              <Table.HeaderCell>Code</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Code status</Table.HeaderCell>
              <Table.HeaderCell>Paid to</Table.HeaderCell>
              <Table.HeaderCell>Created</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.ambassadors.map((ambassador) => (
              <Table.Row
                key={ambassador.id}
                className="cursor-pointer"
                onClick={() => setSelectedId(ambassador.id)}
              >
                <Table.Cell>{ambassador.name}</Table.Cell>
                <Table.Cell>{ambassador.country}</Table.Cell>
                <Table.Cell>{ambassador.code}</Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={ambassador.status === "active" ? "green" : "grey"}>
                    {ambassador.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={ambassador.promotion_status === "active" ? "green" : "orange"}>
                    {ambassador.promotion_status ?? "unknown"}
                  </Badge>
                </Table.Cell>
                <Table.Cell>{ambassador.payout_to}</Table.Cell>
                <Table.Cell>{formatDate(ambassador.created_at)}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      ) : null}
      <AmbassadorDrawer ambassador={selected} onClose={() => setSelectedId(null)} />
      <AmbassadorFormModalHost open={adding} onOpenChange={setAdding} />
    </>
  )
}
