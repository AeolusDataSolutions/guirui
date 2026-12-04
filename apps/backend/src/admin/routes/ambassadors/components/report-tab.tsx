import { Button, Heading, Input, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { downloadReportCsv, useAmbassadorReport } from "../../../hooks/api/ambassadors"
import { defaultReportPeriod, isValidPeriod } from "../../../lib/ambassador-format"
import { ReportCard } from "./report-card"

export const ReportTab = () => {
  const [period, setPeriod] = useState(() => defaultReportPeriod())
  const [downloading, setDownloading] = useState(false)
  const valid = isValidPeriod(period)
  const { data, isPending, error } = useAmbassadorReport(period, valid)

  const download = async () => {
    setDownloading(true)
    try {
      await downloadReportCsv(period)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed")
    } finally {
      setDownloading(false)
    }
  }

  const cards = (data?.report.ambassadors ?? []).flatMap((entry) =>
    entry.currencies.map((currency) => ({ entry, currency }))
  )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Monthly report</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Run it in the first days of the month for the month just ended.
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="month"
            size="small"
            aria-label="Report month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
          <Button size="small" variant="secondary" disabled={!valid || downloading} isLoading={downloading} onClick={download}>
            Download CSV
          </Button>
        </div>
      </div>
      {!valid ? <Text className="px-6 py-4 text-ui-fg-subtle">Pick a month.</Text> : null}
      {valid && isPending ? <Text className="px-6 py-4" role="status">Loading report...</Text> : null}
      {error ? <Text className="px-6 py-4 text-ui-fg-error" role="alert">{error.message}</Text> : null}
      {data && cards.length === 0 ? (
        <Text className="px-6 py-4 text-ui-fg-subtle">No ambassador orders for this month.</Text>
      ) : null}
      <div className="divide-y">
        {cards.map(({ entry, currency }) => (
          <ReportCard
            key={`${entry.ambassador.id}-${currency.currency_code}`}
            entry={entry}
            currency={currency}
            period={data?.report.period ?? period}
          />
        ))}
      </div>
    </>
  )
}
