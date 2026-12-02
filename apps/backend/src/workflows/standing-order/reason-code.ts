import { StandingOrderEvents } from "../../utils/standing-order/event-names"
import type { ReasonCode } from "../../utils/standing-order/notice-reasons"
import { ITEM_PROBLEMS } from "../../utils/standing-order/run-items"
import { RUN_REASONS } from "../../utils/standing-order/run-plan"
import { PAUSED_BY_ADMIN, PAUSED_BY_BUYER } from "./change"
import { COMPANY_SUSPENDED } from "./pause-for-company"
import { CHARGE_PROBLEMS } from "./run-facts"

/** The fixed reasons a run or an order stops for, by their stored text. */
const CODES: Record<string, ReasonCode> = {
  [RUN_REASONS.late]: "late",
  [RUN_REASONS.notReminded]: "not_reminded",
  [RUN_REASONS.overTold]: "total_rose",
  [RUN_REASONS.declined]: "card_declined",
  [RUN_REASONS.company]: "business_not_approved",
  [COMPANY_SUSPENDED]: "business_not_approved",
  [PAUSED_BY_BUYER]: "paused_by_you",
  [PAUSED_BY_ADMIN]: "paused_by_guirui",
  [RUN_REASONS.paymentCanceled]: "payment_failed",
  [RUN_REASONS.notConfirmed]: "payment_failed",
  [RUN_REASONS.unknownPayment]: "payment_failed",
  [CHARGE_PROBLEMS.provider]: "card_unusable",
  [CHARGE_PROBLEMS.card]: "card_unusable",
  [CHARGE_PROBLEMS.spendingLimit]: "spending_limit",
  [ITEM_PROBLEMS.stock]: "out_of_stock",
  [ITEM_PROBLEMS.unavailable]: "item_unavailable",
  [ITEM_PROBLEMS.unpriced]: "item_unavailable",
  [ITEM_PROBLEMS.empty]: "item_unavailable",
  [ITEM_PROBLEMS.shipping]: "shipping_cost",
}

/**
 * The code a buyer is told for an event's reason. A failed payment is always
 * a decline, whatever Stripe said. A reason not in the list (an error, an
 * address problem) is "other". Null when there is no reason.
 */
export function reasonCodeOf(event: string, reason: string | null | undefined): ReasonCode | null {
  if (event === StandingOrderEvents.PaymentFailed) {
    return "card_declined"
  }
  if (!reason) {
    return null
  }
  return Object.prototype.hasOwnProperty.call(CODES, reason) ? CODES[reason] : "other"
}
