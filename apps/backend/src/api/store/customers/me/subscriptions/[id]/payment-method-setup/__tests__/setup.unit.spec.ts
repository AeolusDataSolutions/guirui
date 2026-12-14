import { CANADA_STRIPE_CARD_PROVIDER, STRIPE_CARD_PROVIDER } from "../../../../../../../../scripts/payment-providers"
import { cardSetupProviderOf, clientSecretOf } from "../setup"

describe("cardSetupProviderOf", () => {
  it("uses the subscription's own Stripe provider, Canada or US", () => {
    expect(cardSetupProviderOf({ id: "sub_ca", payment_context: { payment_provider_id: CANADA_STRIPE_CARD_PROVIDER } })).toBe(
      "pp_stripe_stripe-ca"
    )
    expect(cardSetupProviderOf({ id: "sub_us", payment_context: { payment_provider_id: STRIPE_CARD_PROVIDER } })).toBe(
      "pp_stripe_stripe"
    )
  })

  it("refuses a subscription that has no Stripe card provider", () => {
    expect(cardSetupProviderOf({ id: "sub_none" })).toBeNull()
    expect(cardSetupProviderOf({ id: "sub_manual", payment_context: { payment_provider_id: "pp_system_default" } })).toBeNull()
    expect(cardSetupProviderOf({ id: "sub_bancontact", payment_context: { payment_provider_id: "pp_stripe_bancontact" } })).toBeNull()
  })
})

describe("clientSecretOf", () => {
  it("reads the SetupIntent client secret from the payment module result", () => {
    expect(clientSecretOf({ id: "seti_1", data: { client_secret: "seti_1_secret_x" } })).toBe("seti_1_secret_x")
  })

  it("returns null when Stripe gave no usable secret", () => {
    expect(clientSecretOf(undefined)).toBeNull()
    expect(clientSecretOf({ id: "seti_1", data: {} })).toBeNull()
    expect(clientSecretOf({ id: "seti_1", data: { client_secret: "   " } })).toBeNull()
  })
})
