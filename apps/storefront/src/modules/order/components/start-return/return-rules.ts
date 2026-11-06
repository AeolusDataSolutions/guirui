/**
 * Rules for "Start a return". Pure and client-safe. Only unopened items can be
 * returned (see returnsPolicy.openedNotReturnable), inside the 30 day window.
 * The window runs from delivery. Until a delivery date exists it runs from
 * shipment plus the longest transit time (8 days).
 */

import { returnsPolicy, supportEmail } from "@lib/policies"

export type ReturnFulfillment = {
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
}

/** Quantities Medusa tracks per line item, when the store order exposes them. */
export type ItemDetailQuantities = {
  fulfilled_quantity: number
  return_requested_quantity: number
}

export type ReturnableSource = {
  quantity: number
  detail?: ItemDetailQuantities | null
}

export const RETURN_WINDOW_DAYS = returnsPolicy.returnWindowDays
/** Longest transit time, used when no delivery date is known yet. */
export const TRANSIT_ALLOWANCE_DAYS = 8

const DAY_MS = 24 * 60 * 60 * 1000

const toDate = (value: string | Date | null | undefined): Date | null => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const latest = (dates: (string | Date | null | undefined)[]): Date | null => {
  let best: Date | null = null

  for (const value of dates) {
    const date = toDate(value)
    if (date && (!best || date > best)) best = date
  }

  return best
}

export type ReturnWindow =
  | { status: "not_shipped" }
  | { status: "open"; deadline: Date; estimated: boolean }
  | { status: "closed"; deadline: Date; estimated: boolean }

/**
 * The 30 day window. `estimated` is true when no delivery date exists yet and
 * the deadline is counted from shipment plus the transit allowance.
 */
export function returnWindow(
  fulfillments: ReturnFulfillment[] | null | undefined,
  now: Date = new Date()
): ReturnWindow {
  const live = (fulfillments ?? []).filter((f) => !f.canceled_at)
  const delivered = latest(live.map((f) => f.delivered_at))
  const shipped = latest(live.map((f) => f.shipped_at))

  let start: Date
  let estimated: boolean

  if (delivered) {
    start = delivered
    estimated = false
  } else if (shipped) {
    start = new Date(shipped.getTime() + TRANSIT_ALLOWANCE_DAYS * DAY_MS)
    estimated = true
  } else {
    return { status: "not_shipped" }
  }

  const deadline = new Date(start.getTime() + RETURN_WINDOW_DAYS * DAY_MS)
  const open = now.getTime() <= deadline.getTime()

  return open
    ? { status: "open", deadline, estimated }
    : { status: "closed", deadline, estimated }
}

/**
 * Units of a line that can still be returned. Uses fulfilled minus requested
 * when the store order exposes the detail. Otherwise every unit counts once the
 * order has shipped.
 */
export function returnableQuantity(
  item: ReturnableSource,
  orderHasShipped: boolean
): number {
  if (item.detail) {
    return Math.max(
      0,
      item.detail.fulfilled_quantity - item.detail.return_requested_quantity
    )
  }

  return orderHasShipped ? Math.max(0, item.quantity) : 0
}

/** Turns a failed return request into a message a customer can act on. */
export function returnErrorMessage(status: number | undefined): string {
  switch (status) {
    case 400:
      return "Some of these items can no longer be returned online. Refresh the page and try again."
    case 403:
    case 404:
      return `We could not find this order. Open it again from your confirmation email, or email ${supportEmail}.`
    case 409:
      return "A return for these items is already open."
    case 429:
      return "Too many attempts. Please wait a few minutes and try again."
    default:
      return "We could not start your return just now. Please try again in a moment."
  }
}

export type ReturnFormInput = {
  orderId: string
  returnShippingOptionId?: string
  unopenedConfirmed: boolean
  note: string
  items: { id: string; quantity: string; max?: number }[]
}

export type ReturnLine = { id: string; quantity: number }

export type ParsedReturn =
  | { ok: true; items: ReturnLine[]; note: string | null }
  | { ok: false; error: string }

/**
 * Checks the submitted return form and returns clean lines. Quantities must be
 * whole numbers from 1 up to what the customer can still return.
 */
export function parseReturnForm(input: ReturnFormInput): ParsedReturn {
  if (!input.orderId) {
    return { ok: false, error: "We could not find this order. Please try again." }
  }

  if (input.items.length === 0) {
    return { ok: false, error: "Choose at least one item to return." }
  }

  if (!input.unopenedConfirmed) {
    return {
      ok: false,
      error: "Please confirm the items are unopened and in their original packaging.",
    }
  }

  const items: ReturnLine[] = []

  for (const item of input.items) {
    const quantity = Number(item.quantity)
    const max = item.max ?? Number.POSITIVE_INFINITY

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > max) {
      return { ok: false, error: "One of the item quantities is not valid." }
    }

    items.push({ id: item.id, quantity })
  }

  return { ok: true, items, note: input.note.trim() || null }
}
