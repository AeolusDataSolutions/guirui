/** A quote that has not been paid for. It can still be changed or deleted. */
export const UNPAID_STATUSES = ["incomplete", "unpaid"] as const
/**
 * The purchase went through. Later statuses follow as the parcel moves.
 * "pending" is left out on purpose: Chit Chats does not say whether it is paid,
 * so a purchase keeps waiting for "ready".
 */
export const BOUGHT_STATUSES = [
  "ready",
  "in_transit",
  "received",
  "released",
  "inducted",
  "resolved",
  "delivered",
  "exception",
] as const
export const FAILED_STATUS = "postage_purchase_failed"
export const IN_FLIGHT_STATUS = "postage_requested"
/** Nothing is left to refund or delete. */
export const ENDED_STATUSES = [
  "canceled",
  "voided",
  "refund_requested",
  "refund_approved",
  "refunded",
] as const

const isIn = (list: readonly string[], status: string): boolean => list.includes(status)

export const isUnpaid = (status: string): boolean => isIn(UNPAID_STATUSES, status)
export const isBought = (status: string): boolean => isIn(BOUGHT_STATUSES, status)
export const isEnded = (status: string): boolean => isIn(ENDED_STATUSES, status)

/** Chit Chats or the carrier has the parcel. */
const MOVING_STATUSES = ["received", "released", "in_transit", "inducted"] as const

export type ParcelState = "moving" | "delivered" | "problem"

/**
 * What a status means for the order. null means nothing to do: the parcel is
 * not handed over yet, the label ended, or ("resolved") the outcome is not said.
 */
export function parcelState(status: string): ParcelState | null {
  if (status === "delivered") return "delivered"
  if (status === "exception") return "problem"
  return isIn(MOVING_STATUSES, status) ? "moving" : null
}
