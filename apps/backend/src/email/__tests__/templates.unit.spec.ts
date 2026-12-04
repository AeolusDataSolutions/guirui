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

it("renders the partnership staff notice with fields, message and admin link", () => {
  const rendered = renderServiceEmail({
    metricName: "Partnership Inquiry",
    profile: { email: "hello@guiruimatcha.com" },
    properties: {
      Organization: "Corner Run Club", Name: "Mei Lin", Email: "mei@example.com", Types: "sampling, creator",
      Country: "CA", City: "Vancouver", WebsiteOrSocial: "@cornerrun", AudienceReach: "1k-10k",
      Timeline: "Spring", Message: "Hello there", AdminURL: "https://api.example.com/app/partnerships",
    },
  })!
  expect(rendered.subject).toBe("New Guirui partnership inquiry")
  expect(rendered.text).toContain("Organization: Corner Run Club\nName: Mei Lin\nEmail: mei@example.com\nTypes: sampling, creator")
  expect(rendered.text).toContain("Hello there")
  expect(rendered.text).toContain("Review in Medusa Admin: https://api.example.com/app/partnerships")
  expect(render("Partnership Inquiry", { Organization: "Run" })).not.toMatch(/undefined|City:|Review in Medusa Admin/)
})

it("renders the ambassador staff notice with fields, message and admin link", () => {
  const rendered = renderServiceEmail({
    metricName: "Ambassador Application",
    profile: { email: "hello@guiruimatcha.com" },
    properties: {
      Name: "Mei Qi", Email: "meiqi@example.com", Country: "US", WhereYouShare: "@meiqi on Instagram",
      Message: "I pour it weekly", AdminURL: "https://api.example.com/app/ambassadors",
    },
  })!
  expect(rendered.subject).toBe("New Guirui ambassador application")
  expect(rendered.text).toContain("Name: Mei Qi\nEmail: meiqi@example.com\nCountry: US\nWhere they share: @meiqi on Instagram")
  expect(rendered.text).toContain("I pour it weekly")
  expect(rendered.text).toContain("Review in Medusa Admin: https://api.example.com/app/ambassadors")
})
