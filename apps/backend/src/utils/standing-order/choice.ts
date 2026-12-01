import { CADENCES, SHIP_DAYS, type CadenceWeeks, type ShipDay } from "./dates"

/** Version of the terms shown next to the "Repeat this order" checkbox. */
export const CONSENT_VERSION = "2026-12-01"

/** What a buyer chose on the cart, stored at `cart.metadata.standing_order`. */
export type Choice = { weeks: CadenceWeeks; day: ShipDay; consent_version: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * The buyer's choice, or null when it is missing, malformed, uses a cadence or
 * ship day that is not offered, or accepted other terms than the current ones.
 * Cart metadata is free-form buyer input, so every field is checked here.
 */
export function parseChoice(value: unknown): Choice | null {
  if (!isRecord(value)) {
    return null
  }
  const { weeks, day, consent_version } = value
  const cadence = CADENCES.find((candidate) => candidate === weeks)
  const shipDay = SHIP_DAYS.find((candidate) => candidate === day)
  if (cadence === undefined || shipDay === undefined || consent_version !== CONSENT_VERSION) {
    return null
  }
  return { weeks: cadence, day: shipDay, consent_version }
}
