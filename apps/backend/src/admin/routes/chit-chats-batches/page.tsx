import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArchiveBox } from "@medusajs/icons"
import {
  Badge,
  Button,
  Checkbox,
  Container,
  Heading,
  Input,
  Select,
  Table,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { safeHttpUrl } from "../../lib/ambassador-format"
import { errorText, formatCad } from "../../lib/chit-chats"
import {
  BATCHES_QUERY_KEY,
  addToBatch,
  createBatch,
  deleteBatch,
  editableBatches,
  fetchBatchBoard,
  parcelTitle,
  removeFromBatch,
  selectedIds,
  type Batch,
  type BatchParcel,
} from "../../lib/chit-chats-batches"

const Note = ({ children }: { children: string }) => (
  <Text size="small" leading="compact" className="px-6 py-4 text-ui-fg-subtle">
    {children}
  </Text>
)

const PdfLink = ({ url, children }: { url: string | null; children: string }) => {
  const safe = url ? safeHttpUrl(url) : null
  return safe ? (
    <a href={safe} target="_blank" rel="noreferrer" className="text-ui-fg-interactive">
      {children}
    </a>
  ) : (
    <span className="text-ui-fg-muted">-</span>
  )
}

const ParcelTable = ({
  parcels,
  selection,
  onToggle,
}: {
  parcels: BatchParcel[]
  selection: Record<string, boolean>
  onToggle: (id: string, checked: boolean) => void
}) => (
  <Table>
    <Table.Header>
      <Table.Row>
        <Table.HeaderCell className="w-8" />
        <Table.HeaderCell>Order</Table.HeaderCell>
        <Table.HeaderCell>Ship to</Table.HeaderCell>
        <Table.HeaderCell>Carrier</Table.HeaderCell>
        <Table.HeaderCell>Tracking</Table.HeaderCell>
        <Table.HeaderCell>Postage</Table.HeaderCell>
        <Table.HeaderCell>Label</Table.HeaderCell>
      </Table.Row>
    </Table.Header>
    <Table.Body>
      {parcels.map((parcel) => (
        <Table.Row key={parcel.shipment_id}>
          <Table.Cell>
            <Checkbox
              aria-label={`Select ${parcelTitle(parcel)}`}
              checked={Boolean(selection[parcel.shipment_id])}
              onCheckedChange={(checked) => onToggle(parcel.shipment_id, checked === true)}
            />
          </Table.Cell>
          <Table.Cell>
            {parcel.order_id ? (
              <Link to={`/orders/${parcel.order_id}`} className="text-ui-fg-interactive">
                {parcelTitle(parcel)}
              </Link>
            ) : (
              <span title="Not bought from Medusa">{parcelTitle(parcel)}</span>
            )}
          </Table.Cell>
          <Table.Cell>{parcel.to_name ?? "-"}</Table.Cell>
          <Table.Cell>{parcel.carrier ?? "-"}</Table.Cell>
          <Table.Cell>{parcel.tracking_number ?? "-"}</Table.Cell>
          <Table.Cell>{formatCad(parcel.amount_cad)}</Table.Cell>
          <Table.Cell>
            <PdfLink url={parcel.label_pdf_url}>PDF</PdfLink>
          </Table.Cell>
        </Table.Row>
      ))}
    </Table.Body>
  </Table>
)

const useRefresh = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: BATCHES_QUERY_KEY })
}

const BatchSection = ({ batch }: { batch: Batch }) => {
  const [selection, setSelection] = useState<Record<string, boolean>>({})
  const refresh = useRefresh()
  const prompt = usePrompt()
  const chosen = selectedIds(batch.shipments, selection)

  const remove = useMutation({
    mutationFn: () => removeFromBatch(batch.id, chosen),
    onSuccess: async () => {
      toast.success(`Took ${chosen.length} parcel(s) out of batch ${batch.id}`)
      setSelection({})
      await refresh()
    },
    onError: (error) => toast.error(errorText(error)),
  })
  const drop = useMutation({
    mutationFn: () => deleteBatch(batch.id),
    onSuccess: async () => {
      toast.success(`Deleted batch ${batch.id}`)
      await refresh()
    },
    onError: (error) => toast.error(errorText(error)),
  })

  const onDelete = async () => {
    const confirmed = await prompt({
      title: `Delete batch ${batch.id}?`,
      description: "The batch is empty. Deleting it removes it from Chit Chats.",
      confirmText: "Delete batch",
      cancelText: "Keep batch",
    })
    if (confirmed) {
      drop.mutate()
    }
  }

  return (
    <div className="divide-y">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <div className="flex items-center gap-x-2">
            <Heading level="h2">Batch {batch.id}</Heading>
            <Badge size="2xsmall" color={batch.editable ? "orange" : "blue"}>
              {batch.status}
            </Badge>
          </div>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {[batch.description, `${batch.shipments.length} parcel(s)`]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </div>
        <div className="flex items-center gap-x-2">
          {batch.label_pdf_url && safeHttpUrl(batch.label_pdf_url) ? (
            <Button size="small" variant="secondary" asChild>
              <a href={safeHttpUrl(batch.label_pdf_url) as string} target="_blank" rel="noreferrer">
                Print batch label
              </a>
            </Button>
          ) : null}
          {batch.editable && chosen.length > 0 ? (
            <Button
              size="small"
              variant="secondary"
              onClick={() => remove.mutate()}
              isLoading={remove.isPending}
              disabled={remove.isPending}
            >
              Take out {chosen.length}
            </Button>
          ) : null}
          {batch.editable && batch.shipments.length === 0 ? (
            <Button
              size="small"
              variant="secondary"
              onClick={onDelete}
              isLoading={drop.isPending}
              disabled={drop.isPending}
            >
              Delete batch
            </Button>
          ) : null}
        </div>
      </div>
      {batch.shipments.length === 0 ? (
        <Note>No parcels in this batch.</Note>
      ) : (
        <ParcelTable
          parcels={batch.shipments}
          selection={batch.editable ? selection : {}}
          onToggle={(id, checked) =>
            batch.editable && setSelection((prev) => ({ ...prev, [id]: checked }))
          }
        />
      )}
    </div>
  )
}

const ChitChatsBatchesPage = () => {
  const [selection, setSelection] = useState<Record<string, boolean>>({})
  const [description, setDescription] = useState("")
  const [target, setTarget] = useState<string>("")
  const refresh = useRefresh()
  const query = useQuery({ queryKey: BATCHES_QUERY_KEY, queryFn: fetchBatchBoard })
  const board = query.data?.chit_chats
  const unbatched = board?.unbatched ?? []
  const chosen = selectedIds(unbatched, selection)
  const open = editableBatches(board)

  const create = useMutation({
    mutationFn: () => createBatch(chosen, description.trim() || undefined),
    onSuccess: async ({ batch }) => {
      toast.success(`Created batch ${batch.id} with ${chosen.length} parcel(s)`)
      setSelection({})
      setDescription("")
      await refresh()
    },
    onError: (error) => toast.error(errorText(error)),
  })
  const add = useMutation({
    mutationFn: () => addToBatch(target, chosen),
    onSuccess: async () => {
      toast.success(`Added ${chosen.length} parcel(s) to batch ${target}`)
      setSelection({})
      await refresh()
    },
    onError: (error) => toast.error(errorText(error)),
  })
  const busy = create.isPending || add.isPending

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex flex-col gap-y-1">
            <div className="flex items-center gap-x-2">
              <Heading level="h1">Chit Chats batches</Heading>
              {board?.enabled && board.mode === "sandbox" ? (
                <Badge color="orange" size="2xsmall">
                  Sandbox
                </Badge>
              ) : null}
            </div>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Group parcels that already have postage, then print one batch label for the
              drop-off or pickup. Buy each label from its order first.
            </Text>
          </div>
        </div>

        {query.isLoading ? (
          <Note>Loading...</Note>
        ) : query.isError || !board ? (
          <Note>{query.error ? errorText(query.error) : "Chit Chats could not be loaded."}</Note>
        ) : !board.enabled ? (
          <Note>Chit Chats is not set up here.</Note>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3 px-6 py-4">
              <Heading level="h2">Ready to batch ({unbatched.length})</Heading>
              {chosen.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    size="small"
                    placeholder="Batch note (optional)"
                    value={description}
                    maxLength={100}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                  <Button
                    size="small"
                    onClick={() => create.mutate()}
                    isLoading={create.isPending}
                    disabled={busy}
                  >
                    New batch with {chosen.length}
                  </Button>
                  {open.length > 0 ? (
                    <>
                      <Select size="small" value={target} onValueChange={setTarget}>
                        <Select.Trigger>
                          <Select.Value placeholder="Open batch" />
                        </Select.Trigger>
                        <Select.Content>
                          {open.map((batch) => (
                            <Select.Item key={batch.id} value={batch.id}>
                              Batch {batch.id}
                            </Select.Item>
                          ))}
                        </Select.Content>
                      </Select>
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => add.mutate()}
                        isLoading={add.isPending}
                        disabled={busy || !target}
                      >
                        Add to batch
                      </Button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
            {unbatched.length === 0 ? (
              <Note>No parcels with postage are waiting for a batch.</Note>
            ) : (
              <ParcelTable
                parcels={unbatched}
                selection={selection}
                onToggle={(id, checked) => setSelection((prev) => ({ ...prev, [id]: checked }))}
              />
            )}
          </>
        )}
      </Container>

      {board?.enabled
        ? board.batches.map((batch) => (
            <Container key={batch.id} className="p-0">
              <BatchSection batch={batch} />
            </Container>
          ))
        : null}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Chit Chats batches",
  icon: ArchiveBox,
  nested: "/orders",
})

export default ChitChatsBatchesPage
