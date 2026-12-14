import { oldPaymentMethodOf, selectPaymentMethodSiblings, type SubscriptionForPaymentMatch } from "../selection"

const card = (reference: string, providerId = "pp_stripe_stripe") => ({
  payment_provider_id: providerId,
  payment_method_reference: reference,
})

const subscription = (overrides: Partial<SubscriptionForPaymentMatch>): SubscriptionForPaymentMatch => ({
  id: "sub_target",
  customer_id: "cus_1",
  status: "active",
  payment_context: card("pm_old"),
  ...overrides,
})

describe("payment method fan-out selection", () => {
  const old = { providerId: "pp_stripe_stripe", reference: "pm_old" }

  it("reads the saved card of a subscription", () => {
    expect(oldPaymentMethodOf(subscription({}))).toEqual(old)
    expect(oldPaymentMethodOf(subscription({ payment_context: null }))).toBeUndefined()
    expect(oldPaymentMethodOf(subscription({ payment_context: card(" ") }))).toBeUndefined()
  })

  it("selects only other subscriptions on the same card and provider", () => {
    const rows = [
      subscription({ id: "sub_other_card", payment_context: card("pm_other") }),
      subscription({ id: "sub_other_provider", payment_context: card("pm_old", "pp_system_default") }),
      subscription({ id: "sub_other_customer", customer_id: "cus_2" }),
      subscription({ id: "sub_paused", status: "paused" }),
      subscription({ id: "sub_past_due", status: "past_due" }),
      subscription({ id: "sub_same" }),
    ]
    expect(
      selectPaymentMethodSiblings(rows, { customerId: "cus_1", excludeId: "sub_target", old }).map((row) => row.id)
    ).toEqual(["sub_paused", "sub_past_due", "sub_same"])
  })

  it.each([
    { status: "cancelled" },
    { cancelled_at: new Date("2026-12-01T00:00:00Z") },
    { cancel_effective_at: "2026-12-01T00:00:00Z" },
  ])("excludes canceled subscriptions %p", (patch) => {
    const rows = [subscription({ id: "sub_canceled", ...patch })]
    expect(selectPaymentMethodSiblings(rows, { customerId: "cus_1", excludeId: "sub_target", old })).toEqual([])
  })

  it("leaves out siblings that were already on the new card", () => {
    const rows = [subscription({ id: "sub_new", payment_context: card("pm_new") })]
    expect(
      selectPaymentMethodSiblings(rows, { customerId: "cus_1", excludeId: "sub_target", old, newReference: "pm_new" })
    ).toEqual([])
  })

  it("selects nothing when the card did not change or there was none", () => {
    const rows = [subscription({ id: "sub_same" })]
    const input = { customerId: "cus_1", excludeId: "sub_target" }
    expect(selectPaymentMethodSiblings(rows, { ...input, old, newReference: "pm_old" })).toEqual([])
    expect(selectPaymentMethodSiblings(rows, { ...input, old: undefined, newReference: "pm_new" })).toEqual([])
  })

  it("never includes the subscription being updated", () => {
    const rows = [subscription({ id: "sub_target" })]
    expect(selectPaymentMethodSiblings(rows, { customerId: "cus_1", excludeId: "sub_target", old })).toEqual([])
  })
})
