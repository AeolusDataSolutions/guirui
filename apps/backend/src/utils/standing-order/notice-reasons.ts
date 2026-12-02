/**
 * Why a run or a standing order stopped, as a fixed code a buyer's notice may
 * carry. The raw reason (a Stripe message, an error) goes only to the owner.
 */
export const REASON_WORDS = {
  late: "We could not charge it on time, so it was not shipped.",
  not_reminded: "We could not send you the total in time, so nothing was charged.",
  total_rose: "The total came to more than we told you, so nothing was charged.",
  card_declined: "Your card was declined.",
  payment_failed: "The payment could not be completed.",
  card_unusable: "Your saved card can no longer be used.",
  spending_limit: "The total is more than your spending limit.",
  business_not_approved: "Your business account is not approved right now.",
  paused_by_you: "You paused it.",
  paused_by_guirui: "Guirui paused it.",
  item_unavailable: "An item is no longer available.",
  out_of_stock: "An item is out of stock.",
  shipping_cost: "Shipping for it is no longer free.",
  other: "Something went wrong on our side. Guirui will be in touch.",
} as const

export type ReasonCode = keyof typeof REASON_WORDS
