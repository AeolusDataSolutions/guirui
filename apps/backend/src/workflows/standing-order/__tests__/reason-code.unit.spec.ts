import { StandingOrderEvents } from "../../../utils/standing-order/event-names"
import { ITEM_PROBLEMS } from "../../../utils/standing-order/run-items"
import { RUN_REASONS } from "../../../utils/standing-order/run-plan"
import { PAUSED_BY_ADMIN, PAUSED_BY_BUYER } from "../change"
import { COMPANY_SUSPENDED } from "../pause-for-company"
import { reasonCodeOf } from "../reason-code"
import { CHARGE_PROBLEMS } from "../run-facts"

describe("reasonCodeOf", () => {
  it.each([
    [RUN_REASONS.late, "late"],
    [RUN_REASONS.notReminded, "not_reminded"],
    [RUN_REASONS.overTold, "total_rose"],
    [RUN_REASONS.declined, "card_declined"],
    [RUN_REASONS.company, "business_not_approved"],
    [COMPANY_SUSPENDED, "business_not_approved"],
    [PAUSED_BY_BUYER, "paused_by_you"],
    [PAUSED_BY_ADMIN, "paused_by_guirui"],
    [RUN_REASONS.paymentCanceled, "payment_failed"],
    [RUN_REASONS.notConfirmed, "payment_failed"],
    [CHARGE_PROBLEMS.card, "card_unusable"],
    [CHARGE_PROBLEMS.provider, "card_unusable"],
    [CHARGE_PROBLEMS.spendingLimit, "spending_limit"],
    [ITEM_PROBLEMS.stock, "out_of_stock"],
    [ITEM_PROBLEMS.unavailable, "item_unavailable"],
    [ITEM_PROBLEMS.unpriced, "item_unavailable"],
    [ITEM_PROBLEMS.empty, "item_unavailable"],
    [ITEM_PROBLEMS.shipping, "shipping_cost"],
    [RUN_REASONS.noTotal, "other"],
    ["The run kept failing: socket hang up", "other"],
  ])("maps %s to %s", (reason, code) => {
    expect(reasonCodeOf(StandingOrderEvents.Held, reason)).toBe(code)
  })

  it("calls any failed payment a decline, whatever Stripe said", () => {
    expect(reasonCodeOf(StandingOrderEvents.PaymentFailed, "Your card has insufficient funds.")).toBe("card_declined")
    expect(reasonCodeOf(StandingOrderEvents.PaymentFailed, undefined)).toBe("card_declined")
  })

  it("has no code when there is no reason", () => {
    expect(reasonCodeOf(StandingOrderEvents.Held, undefined)).toBeNull()
    expect(reasonCodeOf(StandingOrderEvents.Held, "")).toBeNull()
  })
})
