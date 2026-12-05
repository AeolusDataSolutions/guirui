import { renderServiceEmail } from "../templates"
import { buildPlacedOrder } from "../../utils/lifecycle-payloads"

const render = async (metricName: string, properties: Record<string, unknown> = {}) =>
  (await renderServiceEmail({ metricName, properties, profile: { email: "buyer@example.com" } }))!.text

it("shows the saved subscription cadence and account link in the receipt", async () => {
  const previousStorefront = process.env.STOREFRONT_URL
  process.env.STOREFRONT_URL = "https://example.com"
  try {
    const refill = { title: "Ceremonial Matcha", variant_title: "30 g Refill", quantity: 1, unit_price: 28 }
    const order = {
      id: "order_test", email: "buyer@example.com", currency_code: "cad",
      shipping_address: { country_code: "ca" },
    }
    const subscribed = await renderServiceEmail(buildPlacedOrder({
      ...order,
      items: [{ ...refill, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: "8" } }],
    }, { isFirstOrder: true }))

    expect(subscribed?.text).toContain("30 g Refill · Subscription · Every 8 weeks")
    expect(subscribed?.text).toContain("Manage your subscription: https://example.com/ca/account/subscriptions")
    expect(subscribed?.html).toContain('href="https://example.com/ca/account/subscriptions"')

    const oneTime = await renderServiceEmail(buildPlacedOrder({
      ...order,
      items: [refill, { ...refill, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 0 } }],
    }, { isFirstOrder: true }))
    expect(oneTime?.text).not.toMatch(/Subscription ·|Manage your subscription/)
  } finally {
    if (previousStorefront === undefined) delete process.env.STOREFRONT_URL
    else process.env.STOREFRONT_URL = previousStorefront
  }
})

it("includes the available receipt details, including zero tax", async () => {
  const email = await render("Placed Order", {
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

it("omits missing receipt fields and does not promise wholesale shipment email", async () => {
  const retail = await render("Placed Order", { ShippingAddress: {}, Currency: "USD" })
  expect(retail).not.toMatch(/undefined|Shipping address|Subtotal:|Tax:|Brewing guide:/)
  const wholesale = await render("Wholesale Order Placed")
  expect(wholesale).not.toMatch(/email you when it ships/i)
})

it("only shows a complete estimated delivery range", async () => {
  expect(await render("Shipped Order", { EstimatedDeliveryFrom: "2026-11-10", EstimatedDeliveryTo: "2026-11-12" })).toContain("Estimated arrival: 2026-11-10 to 2026-11-12")
  expect(await render("Shipped Order", { EstimatedDeliveryFrom: "2026-11-10" })).not.toContain("Estimated arrival")
})

it.each(["Standing Order Reminder", "Standing Order Payment Failed"])("shows only valid masked card details in %s", async (metric) => {
  expect(await render(metric, { CardBrand: "visa", CardLast4: "4242" })).toContain("Payment card: visa •••• 4242")
  expect(await render(metric, { CardBrand: "visa", CardLast4: "4242424242424242" })).not.toContain("Payment card:")
  expect(await render(metric, { CardBrand: "", CardLast4: "" })).not.toContain("Payment card:")
})

it("renders the partnership staff notice with fields, message and admin link", async () => {
  const rendered = (await renderServiceEmail({
    metricName: "Partnership Inquiry",
    profile: { email: "hello@guiruimatcha.com" },
    properties: {
      Organization: "Corner Run Club", Name: "Mei Lin", Email: "mei@example.com", Types: "sampling, creator",
      Country: "CA", City: "Vancouver", WebsiteOrSocial: "@cornerrun", AudienceReach: "1k-10k",
      Timeline: "Spring", Message: "Hello there", AdminURL: "https://api.example.com/app/partnerships",
    },
  }))!
  expect(rendered.subject).toBe("New Guirui partnership inquiry")
  expect(rendered.text).toContain("Organization: Corner Run Club\nName: Mei Lin\nEmail: mei@example.com\nTypes: sampling, creator")
  expect(rendered.text).toContain("Hello there")
  expect(rendered.text).toContain("Review in Medusa Admin: https://api.example.com/app/partnerships")
  expect(await render("Partnership Inquiry", { Organization: "Run" })).not.toMatch(/undefined|City:|Review in Medusa Admin/)
})

it("renders the ambassador staff notice with fields, message and admin link", async () => {
  const rendered = (await renderServiceEmail({
    metricName: "Ambassador Application",
    profile: { email: "hello@guiruimatcha.com" },
    properties: {
      Name: "Mei Qi", Email: "meiqi@example.com", Country: "US", WhereYouShare: "@meiqi on Instagram",
      Message: "I pour it weekly", AdminURL: "https://api.example.com/app/ambassadors",
    },
  }))!
  expect(rendered.subject).toBe("New Guirui ambassador application")
  expect(rendered.text).toContain("Name: Mei Qi\nEmail: meiqi@example.com\nCountry: US\nWhere they share: @meiqi on Instagram")
  expect(rendered.text).toContain("I pour it weekly")
  expect(rendered.text).toContain("Review in Medusa Admin: https://api.example.com/app/ambassadors")
})

it("renders customer content and the appropriate action in both versions", async () => {
  const email = await renderServiceEmail({
    metricName: "Wholesale Application Approved",
    profile: { email: "buyer@example.com", first_name: "<Lee>" },
    properties: { CompanyName: "Tea & Toast", LoginURL: "https://wholesale.example.com/ca/account" },
  })

  expect(email?.text).toContain("Tea & Toast")
  expect(email?.text).toContain("Sign in to wholesale: https://wholesale.example.com/ca/account")
  expect(email?.html).toContain("#F8F1EC")
  expect(email?.html).toContain("Baskervville")
  expect(email?.html).toContain("Tea &amp; Toast")
  expect(email?.html).toContain("&lt;Lee&gt;")
  expect(email?.html).toContain('href="https://wholesale.example.com/ca/account"')
})

it("keeps unsafe URLs out of customer messages and requires a valid reset link", async () => {
  const properties = { HelpURL: "javascript:alert(1)", BrewGuideURL: "https://example.com/brew" }
  const profile = { email: "buyer@example.com" }
  const email = await renderServiceEmail({ metricName: "Placed Order", properties, profile })

  expect(email?.html).not.toContain("javascript:")
  expect(email?.text).not.toContain("javascript:")
  expect(email?.text).toContain("reply to this email")
  expect(await renderServiceEmail({
    metricName: "Requested Password Reset",
    properties: { ResetURL: "https://fake.example@real.example/reset" },
    profile,
  })).toBeUndefined()
})

it("formats the Placed Order summary as a two-column table with line prices and variant", async () => {
  const email = await renderServiceEmail({
    metricName: "Placed Order",
    profile: { email: "buyer@example.com", first_name: "Shichuan" },
    properties: {
      OrderNumber: 25,
      Currency: "usd",
      Items: [
        { ItemName: "Roasted Hojicha", VariantName: "Refillable Tin + 30g Refill", Quantity: 1, ItemPrice: 22 },
        { ItemName: "Ritual Preparation Set", VariantName: "Default", Quantity: 1, ItemPrice: 79 },
      ],
      Subtotal: 101,
      ShippingTotal: 0,
      TaxTotal: 0,
      TotalValue: 101,
    },
  })

  expect(email?.text).toContain("1 × Roasted Hojicha (Refillable Tin + 30g Refill) — USD 22.00")
  expect(email?.text).toContain("1 × Ritual Preparation Set — USD 79.00")
  expect(email?.html).toContain("Refillable Tin + 30g Refill")
  expect(email?.html).not.toContain(">Default<")
  expect(email?.html).toContain("USD 22.00")
  expect(email?.html).toContain("USD 101.00")
  expect(email?.html).toContain("font-weight:600")
})
