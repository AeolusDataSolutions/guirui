import { verifyCard } from "../verify-card"

const plan = {
  provider_id: "pp_stripe_stripe",
  payment_method_id: "pm_1" as string | null,
  card_brand: null as string | null,
  card_last4: null as string | null,
}

const stripe = (status: number, body: unknown) => ({
  apiKey: "sk_test_x" as string | undefined,
  fetch: jest.fn(async () => ({ ok: status < 300, status, text: async () => JSON.stringify(body) })),
})

describe("verifyCard", () => {
  it("fills in the brand and last four of a bare payment method", async () => {
    const deps = stripe(200, { id: "pm_1", type: "card", card: { brand: "visa", last4: "4242" } })
    const warn = jest.fn()
    await expect(verifyCard(plan, deps, warn)).resolves.toEqual({
      ...plan,
      card_brand: "visa",
      card_last4: "4242",
    })
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ["another method", 200, { id: "pm_1", type: "us_bank_account" }],
    ["a method Stripe does not have", 404, { error: { code: "resource_missing" } }],
  ])("refuses %s", async (_name, status, body) => {
    await expect(verifyCard(plan, stripe(status, body), jest.fn())).resolves.toBeNull()
  })

  it("keeps the plan and warns when Stripe cannot answer", async () => {
    const warn = jest.fn()
    await expect(verifyCard(plan, stripe(500, { error: {} }), warn)).resolves.toEqual(plan)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["the manual provider", { ...plan, provider_id: "pp_system_default", payment_method_id: null }],
    ["a card that is already known", { ...plan, card_brand: "visa", card_last4: "4242" }],
  ])("does not call Stripe for %s", async (_name, given) => {
    const deps = stripe(200, {})
    await expect(verifyCard(given, deps, jest.fn())).resolves.toEqual(given)
    expect(deps.fetch).not.toHaveBeenCalled()
  })

  it("does not call Stripe without a key", async () => {
    const deps = { ...stripe(200, {}), apiKey: undefined }
    await expect(verifyCard(plan, deps, jest.fn())).resolves.toEqual(plan)
    expect(deps.fetch).not.toHaveBeenCalled()
  })
})
