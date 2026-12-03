import { renderServiceEmail } from "../templates"

const render = (metricName: string, properties: Record<string, unknown> = {}) =>
  renderServiceEmail({ metricName, properties, profile: { email: "buyer@example.com" } })!.text

it("includes the available receipt details, including zero tax", () => {
  const email = render("Placed Order", {
    Currency: "usd", Subtotal: 90, ShippingTotal: 8, TaxTotal: 0, TotalValue: 98,
    ShippingAddress: { FirstName: "Lee", Address1: "123 Main", City: "Portland", CountryCode: "us" },
    ReturnsPolicyURL: "https://example.com/returns", BrewGuideURL: "https://example.com/brew",
  })
  expect(email).toContain("Subtotal: USD 90.00")
  expect(email).toContain("Shipping: USD 8.00")
  expect(email).toContain("Tax: USD 0.00")
  expect(email).toContain("Shipping address\nLee\n123 Main\nPortland\nus")
  expect(email).toContain("Returns policy: https://example.com/returns")
  expect(email).toContain("Brewing guide: https://example.com/brew")
})

it("omits missing receipt fields and does not promise wholesale shipment email", () => {
  const retail = render("Placed Order", { ShippingAddress: {}, Currency: "USD" })
  expect(retail).not.toMatch(/undefined|Shipping address|Subtotal:|Tax:|Brewing guide:/)
  const wholesale = render("Wholesale Order Placed")
  expect(wholesale).not.toMatch(/email you when it ships/i)
})

it("only shows a complete estimated delivery range", () => {
  expect(render("Shipped Order", { EstimatedDeliveryFrom: "2026-11-10", EstimatedDeliveryTo: "2026-11-12" })).toContain("Estimated arrival: 2026-11-10 to 2026-11-12")
  expect(render("Shipped Order", { EstimatedDeliveryFrom: "2026-11-10" })).not.toContain("Estimated arrival")
})

it.each(["Standing Order Reminder", "Standing Order Payment Failed"])("shows only valid masked card details in %s", (metric) => {
  expect(render(metric, { CardBrand: "visa", CardLast4: "4242" })).toContain("Payment card: visa •••• 4242")
  expect(render(metric, { CardBrand: "visa", CardLast4: "4242424242424242" })).not.toContain("Payment card:")
  expect(render(metric, { CardBrand: "", CardLast4: "" })).not.toContain("Payment card:")
})
