import { Button, Drawer, Input, Label, Prompt, Text, Textarea, toast } from "@medusajs/ui"
import { useId, useState } from "react"
import { useUpdateAmbassador, type Ambassador } from "../../../hooks/api/ambassadors"
import { formatDate } from "../../../lib/ambassador-format"
import { ShareLinks } from "./share-links"

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-x-4">
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text size="small" leading="compact" className="text-right break-all">
      {value}
    </Text>
  </div>
)

export const AmbassadorDrawerBody = ({
  ambassador,
  onClose,
}: {
  ambassador: Ambassador
  onClose: () => void
}) => {
  const payoutId = useId()
  const notesId = useId()
  const [payoutEmail, setPayoutEmail] = useState(ambassador.payout_email ?? "")
  const [notes, setNotes] = useState(ambassador.notes ?? "")
  const [confirmEnd, setConfirmEnd] = useState(false)
  const { mutate, isPending, error } = useUpdateAmbassador(ambassador.id)

  const dirty =
    payoutEmail.trim() !== (ambassador.payout_email ?? "") || notes.trim() !== (ambassador.notes ?? "")

  const save = () =>
    mutate(
      { payout_email: payoutEmail.trim() || null, notes: notes.trim() || null },
      { onSuccess: () => { toast.success("Saved"); onClose() } }
    )

  const setStatus = (status: "active" | "ended") =>
    mutate(
      { status },
      {
        onSuccess: () => {
          toast.success(status === "ended" ? "Ambassador ended" : "Ambassador reactivated")
          setConfirmEnd(false)
          onClose()
        },
      }
    )

  return (
    <>
      <Drawer.Header>
        <Drawer.Title>
          {ambassador.name} ({ambassador.code})
        </Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-col gap-y-6 overflow-y-auto">
        <div className="flex flex-col gap-y-2">
          <Row label="Email" value={ambassador.email} />
          <Row label="Country" value={ambassador.country} />
          <Row label="Status" value={ambassador.status} />
          <Row label="Code status" value={ambassador.promotion_status ?? "unknown"} />
          <Row label="Paid to" value={ambassador.payout_to} />
          <Row label="Created" value={formatDate(ambassador.created_at)} />
        </div>
        <ShareLinks code={ambassador.code} />
        <div className="flex flex-col gap-y-1">
          <Label htmlFor={payoutId} size="small" weight="plus">
            Payout email
          </Label>
          <Input id={payoutId} type="email" value={payoutEmail} onChange={(e) => setPayoutEmail(e.target.value)} />
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Leave empty to pay their own email.
          </Text>
        </div>
        <div className="flex flex-col gap-y-1">
          <Label htmlFor={notesId} size="small" weight="plus">
            Notes
          </Label>
          <Textarea id={notesId} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {error ? (
          <Text size="small" className="text-ui-fg-error" role="alert">
            {error.message}
          </Text>
        ) : null}
      </Drawer.Body>
      <Drawer.Footer>
        {ambassador.status === "active" ? (
          <Button size="small" variant="danger" disabled={isPending} onClick={() => setConfirmEnd(true)}>
            End ambassador
          </Button>
        ) : (
          <Button size="small" variant="secondary" disabled={isPending} onClick={() => setStatus("active")}>
            Reactivate
          </Button>
        )}
        <Button size="small" disabled={!dirty || isPending} isLoading={isPending} onClick={save}>
          Save
        </Button>
      </Drawer.Footer>
      <Prompt open={confirmEnd} onOpenChange={setConfirmEnd}>
        <Prompt.Content>
          <Prompt.Header>
            <Prompt.Title>End {ambassador.name}?</Prompt.Title>
            <Prompt.Description>
              Ending deactivates the code. Orders already placed still earn commission.
            </Prompt.Description>
          </Prompt.Header>
          <Prompt.Footer>
            <Prompt.Cancel disabled={isPending}>Cancel</Prompt.Cancel>
            <Button size="small" variant="danger" isLoading={isPending} onClick={() => setStatus("ended")}>
              End ambassador
            </Button>
          </Prompt.Footer>
        </Prompt.Content>
      </Prompt>
    </>
  )
}

export const AmbassadorDrawer = ({
  ambassador,
  onClose,
}: {
  ambassador: Ambassador | null
  onClose: () => void
}) => (
  <Drawer open={ambassador !== null} onOpenChange={(open) => !open && onClose()}>
    <Drawer.Content>
      {ambassador ? <AmbassadorDrawerBody key={ambassador.id} ambassador={ambassador} onClose={onClose} /> : null}
    </Drawer.Content>
  </Drawer>
)
