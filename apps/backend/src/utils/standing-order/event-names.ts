export const StandingOrderEvents = {
  Started: "standing_order.started",
  Reminder: "standing_order.reminder",
  PaymentFailed: "standing_order.payment_failed",
  Held: "standing_order.held",
  Paused: "standing_order.paused",
  Canceled: "standing_order.canceled",
  NeedsAttention: "standing_order.needs_attention",
} as const

/** `lines` are what a reminder told the buyer: variant, quantity, unit price in dollars. */
export type StandingOrderEventData = {
  id: string
  run_id?: string
  reason?: string
  /** ISO time the event happened. */
  at?: string
  lines?: { variant_id: string; quantity: number; unit: number }[]
}
