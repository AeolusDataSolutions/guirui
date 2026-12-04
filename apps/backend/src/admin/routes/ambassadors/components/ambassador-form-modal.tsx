import { Button, FocusModal, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useId, useState, type ReactNode } from "react"
import {
  CODE_HELP_TEXT,
  isValidCode,
  normalizeCode,
  type AmbassadorCountry,
} from "../../../lib/ambassador-format"
import {
  useCreateAmbassador,
  type Ambassador,
  type CreateAmbassadorInput,
} from "../../../hooks/api/ambassadors"
import { ShareLinks } from "./share-links"

export type AmbassadorPrefill = { name: string; email: string; country: AmbassadorCountry }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  prefill?: AmbassadorPrefill
  onCreated?: (ambassador: Ambassador) => void
}

const Field = ({ label, htmlFor, hint, children }: {
  label: string
  htmlFor: string
  hint?: string
  children: ReactNode
}) => (
  <div className="flex flex-col gap-y-1">
    <Label htmlFor={htmlFor} size="small" weight="plus">
      {label}
    </Label>
    {children}
    {hint ? (
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        {hint}
      </Text>
    ) : null}
  </div>
)

export const AmbassadorFormModal = ({ open, onOpenChange, prefill, onCreated }: Props) => {
  const ids = { name: useId(), email: useId(), country: useId(), code: useId(), payout: useId(), notes: useId() }
  const [name, setName] = useState(prefill?.name ?? "")
  const [email, setEmail] = useState(prefill?.email ?? "")
  const [country, setCountry] = useState<AmbassadorCountry>(prefill?.country ?? "US")
  const [code, setCode] = useState("")
  const [payoutEmail, setPayoutEmail] = useState("")
  const [notes, setNotes] = useState("")
  const [created, setCreated] = useState<Ambassador | null>(null)
  const { mutate, isPending, error } = useCreateAmbassador()

  const canSubmit = name.trim() !== "" && email.trim() !== "" && isValidCode(code)

  const submit = () => {
    const body: CreateAmbassadorInput = {
      name: name.trim(),
      email: email.trim(),
      country,
      code,
      ...(payoutEmail.trim() ? { payout_email: payoutEmail.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }
    mutate(body, {
      onSuccess: ({ ambassador }) => {
        setCreated(ambassador)
        toast.success(`Created ${ambassador.code}`)
        onCreated?.(ambassador)
      },
    })
  }

  return (
    <FocusModal open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <FocusModal.Content>
        <FocusModal.Header>
          <FocusModal.Title className="sr-only">Add ambassador</FocusModal.Title>
          {created ? null : (
            <Button size="small" onClick={submit} disabled={!canSubmit || isPending} isLoading={isPending}>
              Create ambassador
            </Button>
          )}
        </FocusModal.Header>
        <FocusModal.Body className="flex flex-col items-center overflow-y-auto py-12">
          <div className="flex w-full max-w-[560px] flex-col gap-y-6">
            {created ? (
              <>
                <Text weight="plus">
                  {created.name} is set up. Send them these links.
                </Text>
                <ShareLinks code={created.code} />
                <div>
                  <Button size="small" variant="secondary" onClick={() => onOpenChange(false)}>
                    Done
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Field label="Name" htmlFor={ids.name}>
                  <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field label="Email" htmlFor={ids.email}>
                  <Input id={ids.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label="Country" htmlFor={ids.country}>
                  <select
                    id={ids.country}
                    value={country}
                    onChange={(e) => setCountry(e.target.value as AmbassadorCountry)}
                    className="h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-sm text-ui-fg-base"
                  >
                    <option value="US">United States (paid by PayPal)</option>
                    <option value="CA">Canada (paid by Interac e-Transfer)</option>
                  </select>
                </Field>
                <Field label="Code" htmlFor={ids.code} hint={CODE_HELP_TEXT}>
                  <Input
                    id={ids.code}
                    value={code}
                    maxLength={32}
                    aria-invalid={code !== "" && !isValidCode(code)}
                    onChange={(e) => setCode(normalizeCode(e.target.value))}
                  />
                  {code !== "" && !isValidCode(code) ? (
                    <Text size="small" leading="compact" className="text-ui-fg-error">
                      3 to 32 characters: letters, digits, _ or -, starting with a letter or digit.
                    </Text>
                  ) : null}
                </Field>
                <Field label="Payout email (optional)" htmlFor={ids.payout} hint="Leave empty to pay their own email.">
                  <Input id={ids.payout} type="email" value={payoutEmail} onChange={(e) => setPayoutEmail(e.target.value)} />
                </Field>
                <Field label="Notes (optional)" htmlFor={ids.notes}>
                  <Textarea id={ids.notes} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
                </Field>
                {error ? (
                  <Text size="small" className="text-ui-fg-error" role="alert">
                    {error.message}
                  </Text>
                ) : null}
              </>
            )}
          </div>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  )
}

/** Remount-friendly wrapper: a fresh form each time it opens. */
export const AmbassadorFormModalHost = ({ open, ...rest }: Props) =>
  open ? <AmbassadorFormModal open {...rest} /> : null
