import { describe, expect, it } from "vitest"

import { resolveStripeProviderId } from "../stripe-provider"

const US = "pp_stripe_stripe"
const CA = "pp_stripe_stripe-ca"
const MANUAL = "pp_system_default"

const region = (over = {}) => ({
  selected: "",
  available: [{ id: US }],
  currencyCode: "usd",
  countryCode: "us",
  ...over,
})

describe("resolveStripeProviderId", () => {
  it("uses the selected Stripe-like provider", () => {
    expect(
      resolveStripeProviderId(
        region({ selected: CA, available: [{ id: US }, { id: CA }] })
      )
    ).toBe(CA)
  })

  it("uses the only available Stripe-like provider", () => {
    expect(resolveStripeProviderId(region({ available: [{ id: MANUAL }, { id: CA }] }))).toBe(CA)
  })

  it("prefers the Canada provider for CAD when both are offered", () => {
    expect(
      resolveStripeProviderId(
        region({ available: [{ id: US }, { id: CA }], currencyCode: "cad", countryCode: "ca" })
      )
    ).toBe(CA)
  })

  it("prefers the default provider otherwise when both are offered", () => {
    expect(
      resolveStripeProviderId(region({ available: [{ id: CA }, { id: US }] }))
    ).toBe(US)
  })

  it("ignores a manual selection", () => {
    expect(
      resolveStripeProviderId(region({ selected: MANUAL, available: [{ id: MANUAL }, { id: US }] }))
    ).toBe(US)
  })

  it("returns undefined without a Stripe-like provider", () => {
    expect(resolveStripeProviderId(region({ available: [{ id: MANUAL }] }))).toBeUndefined()
  })
})
