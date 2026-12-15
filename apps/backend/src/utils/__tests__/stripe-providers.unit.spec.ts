import {
  CANADA_STRIPE_CARD_PROVIDER,
  STRIPE_CARD_PROVIDER,
} from "../../scripts/payment-providers"
import {
  stripePaymentModuleProviders,
  stripeProviderConfigs,
} from "../stripe-providers"

const US = { STRIPE_API_KEY: "sk_test_fake_us", STRIPE_WEBHOOK_SECRET: "whsec_fake_us" }
const CA = { STRIPE_CA_API_KEY: "sk_test_fake_ca", STRIPE_CA_WEBHOOK_SECRET: "whsec_fake_ca" }

const env = (vars: Record<string, string>) => vars as NodeJS.ProcessEnv

describe("stripeProviderConfigs", () => {
  it("returns no providers when no Stripe keys are set", () => {
    expect(stripeProviderConfigs(env({}))).toEqual([])
  })

  it("returns only the US provider when only the US key is set", () => {
    const configs = stripeProviderConfigs(env(US))
    expect(configs.map((c) => c.id)).toEqual(["stripe"])
    expect(configs[0].apiKey).toBe("sk_test_fake_us")
    expect(configs[0].webhookSecret).toBe("whsec_fake_us")
  })

  it("returns only the CA provider when only the CA key is set", () => {
    const configs = stripeProviderConfigs(env(CA))
    expect(configs.map((c) => c.id)).toEqual(["stripe-ca"])
    expect(configs[0].apiKey).toBe("sk_test_fake_ca")
    expect(configs[0].webhookSecret).toBe("whsec_fake_ca")
  })

  it("wires each provider to its own key and secret", () => {
    const configs = stripeProviderConfigs(env({ ...US, ...CA }))
    expect(configs.map((c) => c.id)).toEqual(["stripe", "stripe-ca"])
    const [us, ca] = configs
    expect(us.apiKey).toBe("sk_test_fake_us")
    expect(us.webhookSecret).toBe("whsec_fake_us")
    expect(ca.apiKey).toBe("sk_test_fake_ca")
    expect(ca.webhookSecret).toBe("whsec_fake_ca")
    expect(JSON.stringify(us)).not.toContain("fake_ca")
    expect(JSON.stringify(ca)).not.toContain("fake_us")
  })

  it("throws when the US key has no US webhook secret", () => {
    expect(() => stripeProviderConfigs(env({ STRIPE_API_KEY: "sk_test_fake_us" }))).toThrow(
      "STRIPE_WEBHOOK_SECRET is required when STRIPE_API_KEY is configured."
    )
  })

  it("throws when the CA key has no CA webhook secret", () => {
    expect(() =>
      stripeProviderConfigs(env({ STRIPE_CA_API_KEY: "sk_test_fake_ca" }))
    ).toThrow("STRIPE_CA_WEBHOOK_SECRET is required when STRIPE_CA_API_KEY is configured.")
  })

  it("throws when the CA key does not match the configured mode", () => {
    const message = "The Canadian Stripe API key must match the deployment's Stripe mode."
    expect(() => stripeProviderConfigs(env({ ...CA, STRIPE_CA_MODE: "live" }))).toThrow(message)
    expect(() =>
      stripeProviderConfigs(env({ ...CA, STRIPE_CA_API_KEY: "sk_live_fake_ca", STRIPE_CA_MODE: "test" }))
    ).toThrow(message)
  })

  it("accepts a CA key that matches the configured mode", () => {
    expect(() => stripeProviderConfigs(env({ ...CA, STRIPE_CA_MODE: "test" }))).not.toThrow()
    expect(() =>
      stripeProviderConfigs(env({ ...CA, STRIPE_CA_API_KEY: "sk_live_fake_ca", STRIPE_CA_MODE: "live" }))
    ).not.toThrow()
    expect(() =>
      stripeProviderConfigs(env({ ...CA, STRIPE_CA_API_KEY: "rk_live_fake_ca", STRIPE_CA_MODE: "live" }))
    ).not.toThrow()
  })

  it("does not validate the CA key when only the US provider is configured", () => {
    expect(() => stripeProviderConfigs(env({ ...US, STRIPE_CA_MODE: "live" }))).not.toThrow()
  })
})

describe("stripePaymentModuleProviders", () => {
  it("builds the payment module provider shape", () => {
    expect(stripePaymentModuleProviders(env({ ...US, ...CA }))).toEqual([
      {
        resolve: "@medusajs/payment-stripe",
        id: "stripe",
        options: {
          apiKey: "sk_test_fake_us",
          webhookSecret: "whsec_fake_us",
          automaticPaymentMethods: true,
          capture: true,
        },
      },
      {
        resolve: "@medusajs/payment-stripe",
        id: "stripe-ca",
        options: {
          apiKey: "sk_test_fake_ca",
          webhookSecret: "whsec_fake_ca",
          automaticPaymentMethods: true,
          capture: true,
        },
      },
    ])
  })

  it("returns an empty list when nothing is configured", () => {
    expect(stripePaymentModuleProviders(env({}))).toEqual([])
  })
})

describe("provider id / region constant sync", () => {
  it("keeps provider ids aligned with the payment provider constants", () => {
    expect(CANADA_STRIPE_CARD_PROVIDER.replace("pp_stripe_", "")).toBe("stripe-ca")
    expect(STRIPE_CARD_PROVIDER.replace("pp_stripe_", "")).toBe("stripe")
    const ids = stripeProviderConfigs(env({ ...US, ...CA })).map((c) => `pp_stripe_${c.id}`)
    expect(ids).toEqual([STRIPE_CARD_PROVIDER, CANADA_STRIPE_CARD_PROVIDER])
  })
})
