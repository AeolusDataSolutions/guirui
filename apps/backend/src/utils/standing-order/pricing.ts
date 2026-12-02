/**
 * Prices and settings for standing orders. Money is worked out in whole cents
 * so repeated additions never drift.
 */

import type { PriceBreak } from "../wholesale-price-breaks"

type Env = Record<string, string | undefined>

export type HeldPrice = { amount: number; until: string }

const MAX_PERCENT_OFF = 10

const toCents = (amount: number): number => Math.round(amount * 100)

/** Standing orders are on only when the setting is exactly "true". */
export const isEnabled = (env: Env): boolean => env.STANDING_ORDERS_ENABLED === "true"

/** The repeat-order discount: a whole number from 1 to 10, otherwise none. */
export const percentOff = (env: Env): number => {
  const raw = env.STANDING_ORDERS_PERCENT_OFF
  if (raw === undefined || !/^\d+$/.test(raw)) {
    return 0
  }
  const value = Number(raw)
  return value >= 1 && value <= MAX_PERCENT_OFF ? value : 0
}

const covering = (breaks: readonly PriceBreak[], quantity: number): PriceBreak | undefined =>
  breaks.find(
    ({ min_quantity, max_quantity }) =>
      quantity >= min_quantity && (max_quantity === null || quantity <= max_quantity),
  )

/**
 * The unit price for a quantity on a date: the lowest of the ladder price, the
 * list price less the repeat-order discount, and a held price that has not
 * expired. Null when the quantity has no price or the product has no list price.
 */
export const unitPrice = (input: {
  breaks: readonly PriceBreak[]
  quantity: number
  percentOff: number
  held?: HeldPrice | null
  on: string
}): number | null => {
  const ladder = covering(input.breaks, input.quantity)
  const list = covering(input.breaks, 1)
  if (!ladder || !list) {
    return null
  }

  const candidates = [
    toCents(ladder.amount),
    Math.round((toCents(list.amount) * (100 - input.percentOff)) / 100),
    ...(input.held && input.held.until >= input.on ? [toCents(input.held.amount)] : []),
  ]
  return Math.min(...candidates) / 100
}

/** Sum of unit price times quantity for each line. */
export const itemsTotal = (lines: readonly { unit: number; quantity: number }[]): number =>
  lines.reduce((sum, { unit, quantity }) => sum + toCents(unit) * quantity, 0) / 100

/**
 * Lines of a run that a reminder told, priced no higher than told: a price
 * worked out now that is above the told one (a held price lost to an edit for
 * the following run, a hold that ended since) gives way to it, and a lower one
 * stands. Lines that were not told are left as they are.
 */
export const capAtTold = <T extends { variant_id: string; unit: number }>(
  lines: readonly T[],
  told: readonly { variant_id: string; unit: number }[],
): T[] => {
  const toldUnits = new Map(told.map(({ variant_id, unit }) => [variant_id, Number(unit)]))
  return lines.map((line) => {
    const cap = toldUnits.get(line.variant_id)
    return cap !== undefined && cap < line.unit ? { ...line, unit: cap } : line
  })
}
