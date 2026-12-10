import { describe, expect, it } from "vitest"

import { isPaymentStepReady } from "../payment-ready"

const cart = (sessions: unknown[] = [], extra = {}) =>
  ({ total: 10, payment_collection: { payment_sessions: sessions }, ...extra }) as never

describe("isPaymentStepReady", () => {
  it("is ready for a Stripe-like method once details are confirmed, with no session", () => {
    expect(
      isPaymentStepReady({
        cart: cart(),
        selectedProviderId: "pp_stripe_stripe",
        detailsConfirmed: true,
      })
    ).toBe(true)
  })

  it("is not ready for a Stripe-like method without confirmed details, even with a session", () => {
    expect(
      isPaymentStepReady({
        cart: cart([{ provider_id: "pp_stripe_stripe", status: "pending" }]),
        selectedProviderId: "pp_stripe_stripe",
        detailsConfirmed: false,
      })
    ).toBe(false)
  })

  it("needs a pending session for the manual provider", () => {
    const base = { selectedProviderId: "pp_system_default", detailsConfirmed: false }
    expect(isPaymentStepReady({ ...base, cart: cart() })).toBe(false)
    expect(
      isPaymentStepReady({
        ...base,
        cart: cart([{ provider_id: "pp_system_default", status: "pending" }]),
      })
    ).toBe(true)
  })

  it("is ready when a gift card covers the total", () => {
    expect(
      isPaymentStepReady({
        cart: cart([], { total: 0, gift_cards: [{ id: "gc" }] }),
        selectedProviderId: "",
        detailsConfirmed: false,
      })
    ).toBe(true)
  })

  it("is not ready with no method selected", () => {
    expect(
      isPaymentStepReady({ cart: cart(), selectedProviderId: "", detailsConfirmed: true })
    ).toBe(false)
  })
})
