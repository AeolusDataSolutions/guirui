export const StandingOrderEvents = {
  Started: "standing_order.started",
  Reminder: "standing_order.reminder",
  PaymentFailed: "standing_order.payment_failed",
  Held: "standing_order.held",
  Paused: "standing_order.paused",
  Canceled: "standing_order.canceled",
  NeedsAttention: "standing_order.needs_attention",
} as const

export type StandingOrderEventData = { id: string; run_id?: string; reason?: string }
