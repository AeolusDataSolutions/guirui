import type { ReasonCode } from "./notice-reasons"

export const StandingOrderEvents = {
  Started: "standing_order.started",
  Reminder: "standing_order.reminder",
  PaymentFailed: "standing_order.payment_failed",
  Held: "standing_order.held",
  Paused: "standing_order.paused",
  Canceled: "standing_order.canceled",
  NeedsAttention: "standing_order.needs_attention",
  /** A placed order's cart asked for a standing order and none was started. Owner only. */
  NotStarted: "standing_order.not_started",
} as const

export type StandingOrderEventData = {
  id: string
  run_id?: string
  reason?: string
  reason_code?: ReasonCode | null
  /** ISO time the event happened. */
  at?: string
}

/** The data of `NotStarted`: the placed order and a reason code (see `NOT_STARTED_REASONS`). */
export type StandingOrderNotStartedData = {
  order_id: string
  reason: string
}

/** What a reminder told the buyer, stored on the run: unit prices in dollars. */
export type ToldLine = { variant_id: string; quantity: number; unit: number }
