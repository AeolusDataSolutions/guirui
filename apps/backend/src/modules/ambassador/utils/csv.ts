import type { Report } from "./report"

export const REPORT_CSV_COLUMNS = [
  "row_type",
  "ambassador_id",
  "ambassador_name",
  "ambassador_email",
  "country",
  "code",
  "ambassador_status",
  "payout_method",
  "payout_to",
  "currency_code",
  "order_id",
  "display_id",
  "order_date",
  "delivered_at",
  "delivered_at_source",
  "return_window_closes_at",
  "pending_reason",
  "net",
  "refunded",
  "commission",
  "eligible_in_period",
  "commission_in_period",
  "lifetime_commission",
  "total_paid",
  "balance",
  "threshold",
  "meets_threshold",
  "payout_due",
] as const

type Cell = string | number | boolean | null | undefined

/**
 * Quotes a cell. Text that starts with = + - @ or a control character would be
 * read as a formula by a spreadsheet, so it gets a leading apostrophe. Numbers
 * are written as they are.
 */
export function csvCell(value: Cell): string {
  if (value === null || value === undefined) {
    return ""
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/**
 * One table with a row_type column: "summary" is one row per ambassador and
 * currency, "eligible_order" and "pending_order" are that ambassador's orders.
 */
export function reportToCsv(report: Report): string {
  const lines: string[] = [REPORT_CSV_COLUMNS.join(",")]
  const push = (row: Partial<Record<(typeof REPORT_CSV_COLUMNS)[number], Cell>>) =>
    lines.push(REPORT_CSV_COLUMNS.map((column) => csvCell(row[column])).join(","))

  for (const entry of report.ambassadors) {
    const { ambassador } = entry
    const who = {
      ambassador_id: ambassador.id,
      ambassador_name: ambassador.name,
      ambassador_email: ambassador.email,
      country: ambassador.country,
      code: ambassador.code,
      ambassador_status: ambassador.status,
      payout_method: entry.payout_method,
      payout_to: entry.payout_to,
    }
    for (const currency of entry.currencies) {
      push({
        ...who,
        row_type: "summary",
        currency_code: currency.currency_code,
        commission_in_period: currency.commission_in_period,
        lifetime_commission: currency.lifetime_commission,
        total_paid: currency.total_paid,
        balance: currency.balance,
        threshold: currency.threshold,
        meets_threshold: currency.meets_threshold,
        payout_due: currency.payout_due,
      })
      for (const order of currency.eligible_orders) {
        push({
          ...who,
          row_type: "eligible_order",
          currency_code: order.currency_code,
          order_id: order.order_id,
          display_id: order.display_id,
          order_date: order.created_at,
          delivered_at: order.delivered_at,
          delivered_at_source: order.delivered_at_source,
          return_window_closes_at: order.return_window_closes_at,
          net: order.net,
          refunded: order.refunded,
          commission: order.commission,
          eligible_in_period: order.eligible_in_period,
        })
      }
      for (const order of currency.pending_orders) {
        push({
          ...who,
          row_type: "pending_order",
          currency_code: order.currency_code,
          order_id: order.order_id,
          display_id: order.display_id,
          order_date: order.created_at,
          delivered_at: order.delivered_at,
          delivered_at_source: order.delivered_at_source,
          return_window_closes_at: order.return_window_closes_at,
          pending_reason: order.reason,
          net: order.net,
          refunded: order.refunded,
          commission: order.projected_commission,
        })
      }
    }
  }
  return `${lines.join("\r\n")}\r\n`
}
