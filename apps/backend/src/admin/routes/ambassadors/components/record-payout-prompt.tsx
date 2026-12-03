import { Button, Input, Label, Prompt, Text, toast } from "@medusajs/ui"
import { useId, useState } from "react"
import { useRecordPayout } from "../../../hooks/api/ambassadors"
import { formatMoney } from "../../../lib/ambassador-format"

type Props = {
  ambassadorId: string
  ambassadorName: string
  period: string
  currencyCode: string
  suggestedAmount: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

const PayoutForm = ({ ambassadorId, ambassadorName, period, currencyCode, suggestedAmount, onOpenChange }: Omit<Props, "open">) => {
  const amountId = useId()
  const referenceId = useId()
  const [amount, setAmount] = useState(suggestedAmount.toFixed(2))
  const [reference, setReference] = useState("")
  const { mutate, isPending, error } = useRecordPayout(ambassadorId)
  const value = Number(amount)
  const valid = Number.isFinite(value) && value > 0 && Math.round(value * 100) / 100 === value

  const submit = () =>
    mutate(
      {
        period,
        amount: value,
        currency_code: currencyCode.toLowerCase(),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.success(`Recorded ${formatMoney(value, currencyCode)} for ${ambassadorName}`)
          onOpenChange(false)
        },
      }
    )

  return (
    <Prompt.Content>
      <Prompt.Header>
        <Prompt.Title>Record payout for {ambassadorName}</Prompt.Title>
        <Prompt.Description>
          Record it after you have paid, so the balance rolls over correctly. Period {period},{" "}
          {currencyCode.toUpperCase()}.
        </Prompt.Description>
      </Prompt.Header>
      <div className="flex flex-col gap-y-4 px-6 pb-4">
        <div className="flex flex-col gap-y-1">
          <Label htmlFor={amountId} size="small" weight="plus">Amount</Label>
          <Input id={amountId} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="flex flex-col gap-y-1">
          <Label htmlFor={referenceId} size="small" weight="plus">Reference (optional)</Label>
          <Input
            id={referenceId}
            placeholder="PayPal or Interac transaction id"
            maxLength={200}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        {error ? (
          <Text size="small" className="text-ui-fg-error" role="alert">{error.message}</Text>
        ) : null}
      </div>
      <Prompt.Footer>
        <Prompt.Cancel disabled={isPending}>Cancel</Prompt.Cancel>
        <Button size="small" disabled={!valid || isPending} isLoading={isPending} onClick={submit}>
          Record payout
        </Button>
      </Prompt.Footer>
    </Prompt.Content>
  )
}

export const RecordPayoutPrompt = ({ open, onOpenChange, ...rest }: Props) => (
  <Prompt open={open} onOpenChange={(next) => onOpenChange(next)}>
    {open ? <PayoutForm {...rest} onOpenChange={onOpenChange} /> : null}
  </Prompt>
)
