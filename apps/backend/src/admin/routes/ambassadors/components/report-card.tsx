import { Badge, Button, Text } from "@medusajs/ui"
import { useState } from "react"
import type { ReportAmbassador, ReportCurrency } from "../../../hooks/api/ambassadors"
import { formatMoney } from "../../../lib/ambassador-format"
import { RecordPayoutPrompt } from "./record-payout-prompt"
import { EligibleOrders, PendingOrders } from "./report-orders"

const METHODS = { paypal: "PayPal", interac_etransfer: "Interac e-Transfer" } as const

const Stat = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className="flex flex-col gap-y-1">
    <Text size="small" leading="compact" className="text-ui-fg-subtle">{label}</Text>
    <Text size="small" leading="compact" weight={strong ? "plus" : "regular"}>{value}</Text>
  </div>
)

export const ReportCard = ({
  entry,
  currency,
  period,
}: {
  entry: ReportAmbassador
  currency: ReportCurrency
  period: string
}) => {
  const [paying, setPaying] = useState(false)
  const code = currency.currency_code
  const money = (value: number) => formatMoney(value, code)
  const { wholesale, canceled, own_email } = entry.excluded
  const due = currency.meets_threshold && currency.payout_due > 0

  return (
    <div
      className={`flex flex-col gap-y-4 px-6 py-4 ${due ? "bg-ui-bg-highlight" : ""}`}
      data-testid="report-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-x-2">
          <Text weight="plus">{entry.ambassador.name}</Text>
          <Badge size="2xsmall" color="grey">{entry.ambassador.code}</Badge>
          <Badge size="2xsmall" color="grey">{code.toUpperCase()}</Badge>
          {entry.ambassador.status === "ended" ? <Badge size="2xsmall" color="orange">ended</Badge> : null}
        </div>
        {due ? (
          <Button size="small" onClick={() => setPaying(true)}>Record payout</Button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
        <Stat label="Commission this month" value={money(currency.commission_in_period)} />
        <Stat label="Lifetime" value={money(currency.lifetime_commission)} />
        <Stat label="Paid" value={money(currency.total_paid)} />
        <Stat label="Balance" value={money(currency.balance)} />
        <Stat label="Threshold" value={money(currency.threshold)} />
        <Stat
          label={currency.meets_threshold ? "Payout due" : "Payout due (under threshold)"}
          value={money(currency.payout_due)}
          strong={due}
        />
      </div>
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        Pay by {METHODS[entry.payout_method]} to {entry.payout_to}
      </Text>
      <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
        Not counted: {wholesale} wholesale, {canceled} canceled, {own_email} on their own email
      </Text>
      <EligibleOrders orders={currency.eligible_orders} />
      <PendingOrders orders={currency.pending_orders} />
      <RecordPayoutPrompt
        open={paying}
        onOpenChange={setPaying}
        ambassadorId={entry.ambassador.id}
        ambassadorName={entry.ambassador.name}
        period={period}
        currencyCode={code}
        suggestedAmount={currency.payout_due}
      />
    </div>
  )
}
