import { resolveRetailRenewalShipping } from "../retail-renewal-shipping"

const input = { variant_id: "v", sales_channel_id: "sc", region_id: "r", currency_code: "usd", shipping_address: { country_code: "US", postal_code: "12345" }, discount: { discount_type: "percentage", discount_value: 10 } }
function setup(amount = 30, currency = "usd", taxInclusive = false) {
  const calls: any[] = []
  const query = { graph: jest.fn(async (request) => {
    calls.push(request)
    if (request.entity === "product_variant") return { data: [{ product: { shipping_profile: { id: "p" } }, calculated_price: { calculated_amount: amount, is_calculated_price_tax_inclusive: taxInclusive } }] }
    if (request.entity === "region") return { data: [{ currency_code: currency, countries: [{ iso_2: currency === "usd" ? "us" : "ca" }] }] }
    if (request.entity === "sales_channel") return { data: [{ id: "sc", metadata: {} }] }
    if (request.entity === "sales_channels") return { data: [{ stock_locations: [{ fulfillment_sets: [{ id: "fs" }] }] }] }
    if (request.fields.includes("calculated_price.*")) return { data: [{ id: "standard", calculated_price: { calculated_amount: 8 } }, { id: "free", calculated_price: { calculated_amount: 0 } }] }
    return { data: [{ id: "standard", name: "Standard", shipping_profile_id: "p", price_type: "flat", type: { code: "standard" }, provider: { is_enabled: true } }, { id: "free", name: "Free", shipping_profile_id: "p", price_type: "flat", type: { code: "free-standard" }, provider: { is_enabled: true } }, { id: "express", shipping_profile_id: "p", price_type: "flat", type: { code: "express" }, provider: { is_enabled: true } }] }
  }) }
  const fulfillment = { listShippingOptionsForContext: jest.fn(async ({ context }) => [{ id: context.free_shipping ? "free" : "standard" }]) }
  const container = { resolve: (key: string) => key === "query" ? query : fulfillment } as any
  return { container, calls, fulfillment, args: { ...input, currency_code: currency, shipping_address: { ...input.shipping_address, country_code: currency === "usd" ? "us" : "ca" } } }
}

describe("retail renewal shipping", () => {
  it.each([["usd", 60], ["cad", 80]])("uses discounted %s threshold", async (currency, threshold) => {
    const paid = setup(threshold, currency)
    expect(await resolveRetailRenewalShipping(paid.container, paid.args)).toMatchObject({ shipping_option_id: "standard", amount: 8 })
    const free = setup(threshold / 0.9, currency)
    expect(await resolveRetailRenewalShipping(free.container, free.args)).toMatchObject({ shipping_option_id: "free", amount: 0 })
    expect(free.fulfillment.listShippingOptionsForContext.mock.calls[0][0].id).not.toContain("express")
  })
  it("fails closed when a tax-inclusive amount could cross the threshold", async () => {
    const test = setup(100, "usd", true)
    await expect(resolveRetailRenewalShipping(test.container, test.args)).rejects.toThrow("unavailable")
  })
  it("uses paid standard when tax-inclusive amount is below threshold", async () => {
    const test = setup(30, "usd", true)
    expect((await resolveRetailRenewalShipping(test.container, test.args)).amount).toBe(8)
  })
  it("rejects cross-market addresses and accepts a same-country update", async () => {
    const test = setup()
    await expect(resolveRetailRenewalShipping(test.container, { ...test.args, shipping_address: { country_code: "ca" } })).rejects.toThrow("unavailable")
    expect((await resolveRetailRenewalShipping(test.container, { ...test.args, shipping_address: { country_code: "US", postal_code: "90210" } })).amount).toBe(8)
  })
  it("fails when no option is eligible and permits a later retry", async () => {
    const test = setup()
    test.fulfillment.listShippingOptionsForContext.mockResolvedValueOnce([])
    await expect(resolveRetailRenewalShipping(test.container, test.args)).rejects.toThrow("unavailable")
    expect((await resolveRetailRenewalShipping(test.container, test.args)).shipping_option_id).toBe("standard")
  })
})
