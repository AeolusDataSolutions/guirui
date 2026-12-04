import { savedCardFrom } from "../saved-card"

const stripe = (data: Record<string, unknown>, provider_id = "pp_stripe_stripe") => ({
  provider_id,
  data,
})

const intent = (overrides: Record<string, unknown> = {}) => ({
  id: "pi_1",
  setup_future_usage: "off_session",
  payment_method: "pm_1",
  ...overrides,
})

describe("savedCardFrom", () => {
  it("takes the id from a payment method that is only an id", () => {
    expect(savedCardFrom([stripe(intent())], { allowManual: false })).toEqual({
      provider_id: "pp_stripe_stripe",
      payment_method_id: "pm_1",
      card_brand: null,
      card_last4: null,
    })
  })

  it("takes the brand and last four from an expanded card", () => {
    const method = { id: "pm_2", type: "card", card: { brand: "visa", last4: "4242" } }
    expect(
      savedCardFrom([stripe(intent({ payment_method: method }))], { allowManual: false }),
    ).toEqual({
      provider_id: "pp_stripe_stripe",
      payment_method_id: "pm_2",
      card_brand: "visa",
      card_last4: "4242",
    })
  })

  it.each([
    ["no payments", []],
    ["a payment without data", [{ provider_id: "pp_stripe_stripe", data: null }]],
    ["a card that was not saved", [stripe(intent({ setup_future_usage: null }))]],
    ["a card saved for on session use", [stripe(intent({ setup_future_usage: "on_session" }))]],
    ["no payment method", [stripe(intent({ payment_method: null }))]],
    ["an empty payment method id", [stripe(intent({ payment_method: "" }))]],
    [
      "a bank account",
      [stripe(intent({ payment_method: { id: "pm_3", type: "us_bank_account" } }))],
    ],
    ["another provider", [stripe(intent(), "pp_stripe_ideal_stripe")]],
  ])("finds nothing for %s", (_name, payments) => {
    expect(savedCardFrom(payments as never, { allowManual: false })).toBeNull()
  })

  it("accepts the manual provider only when asked to", () => {
    const manual = [{ provider_id: "pp_system_default", data: {} }]
    expect(savedCardFrom(manual, { allowManual: false })).toBeNull()
    expect(savedCardFrom(manual, { allowManual: true })).toEqual({
      provider_id: "pp_system_default",
      payment_method_id: null,
      card_brand: null,
      card_last4: null,
    })
  })

  it("uses the first payment that qualifies", () => {
    const payments = [stripe(intent({ setup_future_usage: null })), stripe(intent({ payment_method: "pm_9" }))]
    expect(savedCardFrom(payments, { allowManual: false })?.payment_method_id).toBe("pm_9")
  })
})


it("keeps the Canadian Stripe provider with the saved card", () => {
  expect(
    savedCardFrom(
      [stripe({ setup_future_usage: "off_session", payment_method: "pm_ca" }, "pp_stripe_stripe-ca")],
      { allowManual: false },
    ),
  ).toMatchObject({ provider_id: "pp_stripe_stripe-ca", payment_method_id: "pm_ca" })
})
