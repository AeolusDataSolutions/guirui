import { CANADA_STRIPE_CARD_PROVIDER, STRIPE_CARD_PROVIDER } from "../../../scripts/payment-providers"
import { gatewayFor } from "../run-gateway"

it.each([
  [STRIPE_CARD_PROVIDER, "sk_test_us"],
  [CANADA_STRIPE_CARD_PROVIDER, "sk_test_ca"],
])("uses the API key for %s", async (providerId, expectedKey) => {
  const stripeFetch = jest.fn().mockResolvedValue(Response.json({
    object: "payment_intent",
    id: "pi_example",
    status: "succeeded",
    amount: 1000,
    currency: "cad",
  }))
  const gateway = gatewayFor(providerId, {
    env: { STRIPE_CA_API_KEY: "sk_test_ca" },
    stripe: { fetch: stripeFetch, apiKey: "sk_test_us" },
    refunded: false,
  })
  await gateway?.retrieve("pi_example")
  expect(stripeFetch).toHaveBeenCalledWith(
    expect.stringContaining("/payment_intents/pi_example"),
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: `Bearer ${expectedKey}` }),
    }),
  )
})
