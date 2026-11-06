/**
 * Delivery window estimates, counted in business days (Monday to Friday, UTC)
 * from the ship date. Weekends and holidays are not special-cased beyond weekends.
 */

import { MedusaError } from "@medusajs/framework/utils"

export type DeliveryWindow = { from: Date; to: Date }

const US_WINDOW = { minDays: 3, maxDays: 5 }
const DEFAULT_WINDOW = { minDays: 5, maxDays: 8 }

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay()
  return day === 0 || day === 6
}

/**
 * Adds whole business days to a date, keeping its UTC time of day.
 * The input date is never mutated.
 */
export function addBusinessDays(date: Date, days: number): Date {
  if (Number.isNaN(date.getTime())) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid date")
  }
  if (!Number.isInteger(days) || days < 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "days must be a non-negative integer"
    )
  }

  const result = new Date(date.getTime())
  let remaining = days
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1)
    if (!isWeekend(result)) {
      remaining -= 1
    }
  }
  return result
}

function windowFor(countryCode?: string | null) {
  return countryCode?.trim().toLowerCase() === "us" ? US_WINDOW : DEFAULT_WINDOW
}

export function estimateDelivery(
  shippedAt: Date,
  countryCode?: string | null
): DeliveryWindow {
  const { minDays, maxDays } = windowFor(countryCode)
  return {
    from: addBusinessDays(shippedAt, minDays),
    to: addBusinessDays(shippedAt, maxDays),
  }
}
