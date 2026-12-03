import { MedusaError } from "@medusajs/framework/utils"
import {
  AmbassadorCountry,
  COMMISSION_RATE,
  DEFAULT_CURRENCY,
  PAYOUT_METHODS,
  PAYOUT_THRESHOLDS,
  RETURN_WINDOW_DAYS,
  TRANSIT_ALLOWANCE_DAYS,
} from "./constants"

/**
 * Pure calculation behind GET /admin/ambassadors/report. It takes plain data
 * (already read from Medusa) and returns what each ambassador is owed, so it
 * can be tested without a database. All times are UTC, all money is in major
 * units (49.99 means US$49.99), as Medusa v2 stores it.
 */

const DAY_MS = 24 * 60 * 60 * 1000

type DateInput = Date | string | null | undefined

export type ReportAmbassador = {
  id: string
  name: string
  email: string
  country: AmbassadorCountry
  code: string
  promotion_id: string
  payout_email: string | null
  status: "active" | "ended"
}

export type ReportFulfillment = {
  shipped_at?: DateInput
  delivered_at?: DateInput
  canceled_at?: DateInput
}

export type ReportItem = {
  quantity: number
  /** Line total before discount, without tax. */
  subtotal: number
  /** Discount on the line, without tax. */
  discount_total: number
  /** Units sent back or waiting to be, from the order's returns. */
  returned_quantity: number
}

export type ReportOrder = {
  id: string
  display_id: number | null
  email: string | null
  created_at: DateInput
  canceled_at?: DateInput
  status?: string | null
  currency_code: string
  is_wholesale: boolean
  /** Codes and promotion ids on the line-item adjustments. */
  adjustment_codes: string[]
  adjustment_promotion_ids: string[]
  fulfillments: ReportFulfillment[]
  items: ReportItem[]
  /** Sum of refunds recorded on the order's payments, tax and shipping included. */
  refunded_total: number
  total: number
  tax_total: number
}

export type ReportPayout = {
  ambassador_id: string
  period: string
  amount: number
  currency_code: string
}

export type ReportWindow = {
  /** The month being paid, YYYY-MM. */
  period: string
  /** First instant of the period. */
  period_start: Date
  /** Orders whose return window closed before this instant are eligible. */
  cutoff: Date
  /** Set when the report was asked for a date instead of a whole month. */
  as_of: string | null
}

export type DeliverySource = "fulfillment" | "estimated_from_shipped_at"

export type EligibleOrder = {
  order_id: string
  display_id: number | null
  created_at: string
  delivered_at: string
  delivered_at_source: DeliverySource
  return_window_closes_at: string
  currency_code: string
  net: number
  refunded: number
  commission: number
  eligible_in_period: boolean
}

export type PendingOrder = {
  order_id: string
  display_id: number | null
  created_at: string
  delivered_at: string | null
  delivered_at_source: DeliverySource | null
  return_window_closes_at: string | null
  reason: "not_shipped" | "in_return_window"
  currency_code: string
  net: number
  refunded: number
  projected_commission: number
}

export type CurrencyReport = {
  currency_code: string
  eligible_orders: EligibleOrder[]
  pending_orders: PendingOrder[]
  commission_in_period: number
  lifetime_commission: number
  total_paid: number
  balance: number
  threshold: number
  meets_threshold: boolean
  /** The balance to pay this run: the balance when it meets the threshold, else 0. */
  payout_due: number
}

export type AmbassadorReport = {
  ambassador: ReportAmbassador
  payout_method: "paypal" | "interac_etransfer"
  /** payout_email, or the ambassador's email when none is set. */
  payout_to: string
  currencies: CurrencyReport[]
  excluded: { wholesale: number; canceled: number; own_email: number }
}

export type Report = {
  period: string
  period_start: string
  cutoff: string
  as_of: string | null
  ambassadors: AmbassadorReport[]
}

export const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** True for a real calendar date written as YYYY-MM-DD (2026-02-30 is not). */
export function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false
  }
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function toDate(value: DateInput): Date | null {
  if (!value) {
    return null
  }
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}

/**
 * Resolves the reporting window. A period (YYYY-MM) covers that whole month. A
 * date (YYYY-MM-DD) counts everything up to the end of that day, inside the
 * month that contains it. With neither, the date is today (UTC).
 */
export function resolveWindow(
  input: { period?: string; as_of?: string },
  now: Date = new Date()
): ReportWindow {
  if (input.period) {
    if (!PERIOD_PATTERN.test(input.period)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid period "${input.period}", expected YYYY-MM`
      )
    }
    const [year, month] = input.period.split("-").map(Number)
    return {
      period: input.period,
      period_start: new Date(Date.UTC(year, month - 1, 1)),
      cutoff: new Date(Date.UTC(year, month, 1)),
      as_of: null,
    }
  }

  const asOf = input.as_of ?? now.toISOString().slice(0, 10)
  if (!isRealDate(asOf)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid as_of "${asOf}", expected YYYY-MM-DD`
    )
  }
  const [year, month, day] = asOf.split("-").map(Number)
  return {
    period: asOf.slice(0, 7),
    period_start: new Date(Date.UTC(year, month - 1, 1)),
    cutoff: new Date(Date.UTC(year, month - 1, day + 1)),
    as_of: asOf,
  }
}

/**
 * When the parcel arrived. The fulfillment's delivered_at wins. Without it the
 * shipped_at plus a transit allowance stands in. An order with several parcels
 * counts from the last one. Canceled fulfillments are ignored, and an order
 * with no shipped fulfillment has no delivery date yet.
 */
export function deliveryOf(
  fulfillments: ReportFulfillment[]
): { delivered_at: Date; source: DeliverySource } | null {
  let latest: { delivered_at: Date; source: DeliverySource } | null = null
  for (const fulfillment of fulfillments) {
    if (toDate(fulfillment.canceled_at)) {
      continue
    }
    const delivered = toDate(fulfillment.delivered_at)
    const shipped = toDate(fulfillment.shipped_at)
    const candidate = delivered
      ? { delivered_at: delivered, source: "fulfillment" as const }
      : shipped
        ? {
            delivered_at: addDays(shipped, TRANSIT_ALLOWANCE_DAYS),
            source: "estimated_from_shipped_at" as const,
          }
        : null
    if (candidate && (!latest || candidate.delivered_at > latest.delivered_at)) {
      latest = candidate
    }
  }
  return latest
}

/**
 * Net order value after returns and refunds, in major units.
 *
 * Gross net is the sum of line subtotals minus line discounts: the product
 * subtotal after the discount, without shipping or tax. What comes off it is
 * the larger of two figures, capped at the gross net:
 *  - the value of returned units, priced at what the customer paid for them
 *    (discounted line value divided by quantity);
 *  - the refunds on the order's payments, with the tax share taken out. Refunds
 *    can include shipping and tax, so this errs toward deducting too much,
 *    never too little. Taking the larger figure, not the sum, avoids counting
 *    a returned item twice when its refund is also on the payment.
 */
export function netValue(order: ReportOrder): { net: number; refunded: number } {
  const gross = order.items.reduce(
    (sum, item) => sum + Math.max(0, item.subtotal - item.discount_total),
    0
  )

  const returnedValue = order.items.reduce((sum, item) => {
    if (item.quantity <= 0 || item.returned_quantity <= 0) {
      return sum
    }
    const unit = Math.max(0, item.subtotal - item.discount_total) / item.quantity
    return sum + unit * Math.min(item.returned_quantity, item.quantity)
  }, 0)

  const exTaxShare =
    order.total > 0 ? Math.min(1, Math.max(0, (order.total - order.tax_total) / order.total)) : 1
  const refundedValue = Math.max(0, order.refunded_total) * exTaxShare

  const deduction = Math.min(gross, Math.max(returnedValue, refundedValue))
  return { net: round2(gross - deduction), refunded: round2(deduction) }
}

export function commissionFor(net: number): number {
  return round2(net * COMMISSION_RATE)
}

function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase()
}

function isCanceled(order: ReportOrder): boolean {
  return Boolean(toDate(order.canceled_at)) || order.status === "canceled"
}

function usedCode(order: ReportOrder, ambassador: ReportAmbassador): boolean {
  const code = ambassador.code.trim().toUpperCase()
  return (
    order.adjustment_codes.some((candidate) => candidate.trim().toUpperCase() === code) ||
    order.adjustment_promotion_ids.includes(ambassador.promotion_id)
  )
}

const iso = (date: Date) => date.toISOString()

function reportOne(
  ambassador: ReportAmbassador,
  orders: ReportOrder[],
  payouts: ReportPayout[],
  window: ReportWindow
): AmbassadorReport {
  const excluded = { wholesale: 0, canceled: 0, own_email: 0 }
  const byCurrency = new Map<string, { eligible: EligibleOrder[]; pending: PendingOrder[] }>()
  const bucket = (currency: string) => {
    const existing = byCurrency.get(currency)
    if (existing) {
      return existing
    }
    const created = { eligible: [] as EligibleOrder[], pending: [] as PendingOrder[] }
    byCurrency.set(currency, created)
    return created
  }
  // Every ambassador shows a row in their own currency, even with no orders.
  bucket(DEFAULT_CURRENCY[ambassador.country])

  const ownEmail = normalizeEmail(ambassador.email)

  for (const order of orders) {
    if (!usedCode(order, ambassador)) {
      continue
    }
    const created = toDate(order.created_at)
    if (created && created >= window.cutoff) {
      continue
    }
    if (order.is_wholesale) {
      excluded.wholesale += 1
      continue
    }
    if (isCanceled(order)) {
      excluded.canceled += 1
      continue
    }
    if (normalizeEmail(order.email) === ownEmail) {
      excluded.own_email += 1
      continue
    }

    const currency = order.currency_code.toLowerCase()
    const { net, refunded } = netValue(order)
    const commission = commissionFor(net)
    const delivery = deliveryOf(order.fulfillments)
    const target = bucket(currency)
    const createdAt = created ? iso(created) : ""

    if (!delivery) {
      target.pending.push({
        order_id: order.id,
        display_id: order.display_id,
        created_at: createdAt,
        delivered_at: null,
        delivered_at_source: null,
        return_window_closes_at: null,
        reason: "not_shipped",
        currency_code: currency,
        net,
        refunded,
        projected_commission: commission,
      })
      continue
    }

    const closes = addDays(delivery.delivered_at, RETURN_WINDOW_DAYS)
    if (closes <= window.cutoff) {
      target.eligible.push({
        order_id: order.id,
        display_id: order.display_id,
        created_at: createdAt,
        delivered_at: iso(delivery.delivered_at),
        delivered_at_source: delivery.source,
        return_window_closes_at: iso(closes),
        currency_code: currency,
        net,
        refunded,
        commission,
        eligible_in_period: closes >= window.period_start,
      })
    } else {
      target.pending.push({
        order_id: order.id,
        display_id: order.display_id,
        created_at: createdAt,
        delivered_at: iso(delivery.delivered_at),
        delivered_at_source: delivery.source,
        return_window_closes_at: iso(closes),
        reason: "in_return_window",
        currency_code: currency,
        net,
        refunded,
        projected_commission: commission,
      })
    }
  }

  // Only payouts up to the reported month count, so an older report is not
  // changed by payouts recorded for a later month.
  const paidByCurrency = new Map<string, number>()
  for (const payout of payouts) {
    if (payout.ambassador_id !== ambassador.id || payout.period > window.period) {
      continue
    }
    const currency = payout.currency_code.toLowerCase()
    bucket(currency)
    paidByCurrency.set(currency, (paidByCurrency.get(currency) ?? 0) + payout.amount)
  }

  const currencies = [...byCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency_code, { eligible, pending }]): CurrencyReport => {
      const sortedEligible = [...eligible].sort((a, b) =>
        a.return_window_closes_at.localeCompare(b.return_window_closes_at)
      )
      const sortedPending = [...pending].sort((a, b) => a.created_at.localeCompare(b.created_at))
      const lifetime = round2(sortedEligible.reduce((sum, order) => sum + order.commission, 0))
      const inPeriod = round2(
        sortedEligible
          .filter((order) => order.eligible_in_period)
          .reduce((sum, order) => sum + order.commission, 0)
      )
      const paid = round2(paidByCurrency.get(currency_code) ?? 0)
      const balance = round2(lifetime - paid)
      const threshold = PAYOUT_THRESHOLDS[currency_code] ?? Number.POSITIVE_INFINITY
      const meets = balance >= threshold
      return {
        currency_code,
        eligible_orders: sortedEligible,
        pending_orders: sortedPending,
        commission_in_period: inPeriod,
        lifetime_commission: lifetime,
        total_paid: paid,
        balance,
        threshold: Number.isFinite(threshold) ? threshold : 0,
        meets_threshold: meets,
        payout_due: meets ? balance : 0,
      }
    })

  return {
    ambassador,
    payout_method: PAYOUT_METHODS[ambassador.country],
    payout_to: ambassador.payout_email?.trim() || ambassador.email,
    currencies,
    excluded,
  }
}

export function buildReport(input: {
  ambassadors: ReportAmbassador[]
  orders: ReportOrder[]
  payouts: ReportPayout[]
  window: ReportWindow
}): Report {
  const { ambassadors, orders, payouts, window } = input
  return {
    period: window.period,
    period_start: iso(window.period_start),
    cutoff: iso(window.cutoff),
    as_of: window.as_of,
    ambassadors: [...ambassadors]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((ambassador) => reportOne(ambassador, orders, payouts, window)),
  }
}
