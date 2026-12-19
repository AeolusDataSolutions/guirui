import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { CreateLabelModal } from "../components/chit-chats/create-label-modal"
import { ExistingLabels } from "../components/chit-chats/existing-labels"
import { chitChatsQueryKey, fetchChitChats } from "../lib/chit-chats"

const Note = ({ children }: { children: string }) => (
  <div className="px-6 py-4">
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {children}
    </Text>
  </div>
)

const OrderChitChatsWidget = ({ data: order }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const [open, setOpen] = useState(false)
  const query = useQuery({
    queryKey: chitChatsQueryKey(order.id),
    queryFn: () => fetchChitChats(order.id),
  })

  const state = query.data?.chit_chats
  const canceled = order.status === "canceled"
  const canCreate = Boolean(state?.enabled) && !canceled && (state?.items.length ?? 0) > 0

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-x-2">
          <Heading level="h2">Chit Chats</Heading>
          {state?.enabled && state.mode === "sandbox" ? (
            <Badge color="orange" size="2xsmall">
              Sandbox
            </Badge>
          ) : null}
        </div>
        {canCreate ? (
          <Button size="small" variant="secondary" onClick={() => setOpen(true)}>
            Create label
          </Button>
        ) : null}
      </div>

      {query.isLoading ? (
        <Note>Loading...</Note>
      ) : query.isError || !state ? (
        <Note>Chit Chats could not be loaded.</Note>
      ) : !state.enabled ? (
        <Note>Chit Chats is not set up here.</Note>
      ) : (
        <>
          {state.labels.length === 0 ? <Note>No labels yet.</Note> : null}
          <ExistingLabels orderId={order.id} labels={state.labels} />
        </>
      )}

      {open && state ? (
        <CreateLabelModal
          orderId={order.id}
          items={state.items}
          mode={state.mode}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.after",
})

export default OrderChitChatsWidget
