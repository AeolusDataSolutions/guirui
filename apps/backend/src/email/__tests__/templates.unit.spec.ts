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

it("identifies future refill deliveries only on subscribed starter receipts", async () => {
  const order = { id: "order_starter", email: "buyer@example.com", currency_code: "cad", items: [{ title: "Matcha", variant_title: "Refillable Tin + 30g Refill", variant_sku: "GR-CM-T30", quantity: 1, unit_price: 40, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }] }
  const subscribed = await renderServiceEmail(buildPlacedOrder(order, { isFirstOrder: true }))
  expect(subscribed?.text).toContain("Future deliveries: 30g Refill")
  expect(subscribed?.html).toContain("Future deliveries: 30g Refill")
  const oneTime = await renderServiceEmail(buildPlacedOrder({ ...order, items: [{ ...order.items[0], metadata: {} }] }, { isFirstOrder: true }))
  expect(oneTime?.text).not.toContain("Future deliveries:")
  const refill = await renderServiceEmail(buildPlacedOrder({ ...order, items: [{ ...order.items[0], variant_sku: "GR-CM-R30" }] }, { isFirstOrder: true }))
  expect(refill?.text).not.toContain("Future deliveries:")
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
  expect(email).toContain("Shipping to\nLee\n123 Main\nPortland\nUnited States")
  expect(email).toContain("Returns policy: https://example.com/returns")
  expect(email).toContain("Brewing guide: https://example.com/brew")
})

it("omits missing receipt fields", async () => {
  const retail = await render("Placed Order", { ShippingAddress: {}, Currency: "USD" })
  expect(retail).not.toMatch(/undefined|Shipping to|Subtotal:|Tax:|Brewing guide:/)
  const wholesale = await render("Wholesale Order Placed")
  expect(wholesale).not.toMatch(/undefined|Shipping to|Total:/)
})

it("renders the wholesale shipped email with tracking and the order link", async () => {
  const shipped = await render("Wholesale Order Shipped", {
    OrderNumber: "GR-AB12CD",
    CompanyName: "Test Cafe",
    Items: [{ ItemName: "Free sample box", VariantName: "Six 20 g pouches", Quantity: 2 }],
    Tracking: [{ Number: "GFUS0001", URL: "https://chitchats.com/tracking/ABC" }],
    ShippingAddress: { FirstName: "Ada", LastName: "Lee", Company: "Test Cafe", Address1: "1 Main St", City: "Seattle", Province: "WA", PostalCode: "98101", CountryCode: "us" },
    OrderURL: "https://wholesale.example.com/us/account/orders/details/order_01",
  })
  expect(shipped).toContain("Your order for Test Cafe has shipped. You can track it below.")
  expect(shipped).toContain("Track your parcel: https://chitchats.com/tracking/ABC\nTracking number: GFUS0001")
  expect(shipped).toContain("2 × Free sample box (Six 20 g pouches)")
  expect(shipped).toContain("Shipping to\nAda Lee\nTest Cafe\n1 Main St\nSeattle, WA 98101\nUnited States")
  expect(shipped).toContain("In this parcel\n• 2 × Free sample box (Six 20 g pouches)\nOrder number: GR-AB12CD")
  expect(shipped).toContain("https://chitchats.com/tracking/ABC")
  expect(shipped).toContain("/account/orders/details/order_01")
})

it("renders the wholesale shipped email without tracking", async () => {
  const shipped = await render("Wholesale Order Shipped", { OrderNumber: "GR-AB12CD", Tracking: [] })
  expect(shipped).toContain("Your order has shipped.")
  expect(shipped).not.toMatch(/undefined|Tracking number|Track your parcel|track it below|Shipping to/)
})

it("does not repeat a size that is already in the product name", async () => {
  const shipped = await render("Wholesale Order Shipped", {
    Items: [{ ItemName: "01 Mist · 1 kg", VariantName: "1 kg", Quantity: 8 }],
  })
  expect(shipped).toContain("8 × 01 Mist · 1 kg")
  expect(shipped).not.toContain("(1 kg)")
})

it("numbers the parcels and never links an unsafe tracking URL", async () => {
  const shipped = await render("Wholesale Order Shipped", {
    Tracking: [
      { Number: "GFUS0001", URL: "https://chitchats.com/tracking/ABC" },
      { Number: "GFUS0002", URL: "javascript:alert(1)" },
    ],
    ShippingAddress: { CountryCode: "us" },
  })
  expect(shipped).toContain("Track parcel 1: https://chitchats.com/tracking/ABC")
  expect(shipped).toContain("Tracking number: GFUS0002")
  expect(shipped).not.toMatch(/javascript:|Track parcel 2|Shipping to/)
})

it("renders the retail shipped email in the same layout as wholesale", async () => {
  const shipped = await render("Shipped Order", {
    OrderNumber: "GR-YXVGDQ",
    EstimatedDeliveryFrom: "2026-11-10",
    EstimatedDeliveryTo: "2026-11-12",
    Items: [{ ItemName: "Ritual Preparation Set", Quantity: 1 }],
    Tracking: [{ Number: "LX1", URL: "https://chitchats.com/tracking/ABC" }],
    ShippingAddress: { FirstName: "Ada", LastName: "Lee", Address1: "1 Main St", City: "Seattle", Province: "WA", PostalCode: "98101", CountryCode: "us" },
  })
  expect(shipped).toContain("Your order has shipped. You can track it below.")
  expect(shipped).toContain("Track your parcel: https://chitchats.com/tracking/ABC\nTracking number: LX1")
  expect(shipped).toContain("In this parcel\n• 1 × Ritual Preparation Set\nOrder number: GR-YXVGDQ")
  expect(shipped).toContain("Shipping to\nAda Lee\n1 Main St\nSeattle, WA 98101\nUnited States")
  expect(shipped).not.toMatch(/Estimated arrival|cardboard box|A shipment from|undefined/)
})

it.each(["Shipped Order", "Wholesale Order Shipped"])("lists a tracking number entered twice once in %s", async (metric) => {
  const shipped = await render(metric, {
    Tracking: [
      { Number: "923001797797548753", URL: "https://chitchats.com/tracking/q5d" },
      { Number: "923001797797548753", URL: "https://chitchats.com/tracking/q5d" },
    ],
  })
  expect(shipped).toContain("Track your parcel: https://chitchats.com/tracking/q5d")
  expect(shipped).not.toContain("Track parcel 2")
  expect(shipped.match(/Tracking number: 923001797797548753/g)).toHaveLength(1)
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

it("renders the partnership confirmation with a greeting and the inquiry summary", async () => {
  const rendered = (await renderServiceEmail({
    metricName: "Partnership Inquiry Received",
    profile: { email: "mei@example.com", first_name: "Mei" },
    properties: { Organization: "Run & Co", Types: "sampling, creator", Country: "CA" },
  }))!
  expect(rendered.subject).toBe("We received your partnership inquiry")
  expect(rendered.text).toContain("Hi Mei,")
  expect(rendered.text).toContain("on behalf of Run & Co.")
  expect(rendered.text).toContain("Organization: Run & Co\nTopics: sampling, creator\nCountry: CA")
  expect(rendered.text).toContain("reply within 1 business day")
  expect(rendered.html).toContain("Run &amp; Co")
  const bare = (await renderServiceEmail({
    metricName: "Partnership Inquiry Received",
    profile: { email: "mei@example.com" },
    properties: {},
  }))!
  expect(bare.text).toContain("Thanks for reaching out about partnering with Guirui.")
  expect(bare.text).not.toMatch(/undefined|Organization:|Topics:|Country:|Hi /)
})

it("renders the ambassador confirmation with a greeting and what the applicant shared", async () => {
  const rendered = (await renderServiceEmail({
    metricName: "Ambassador Application Received",
    profile: { email: "meiqi@example.com", first_name: "<Mei>" },
    properties: { Country: "US", WhereYouShare: "@meiqi on Instagram" },
  }))!
  expect(rendered.subject).toBe("We received your ambassador application")
  expect(rendered.text).toContain("Hi <Mei>,")
  expect(rendered.text).toContain("Country: US\nWhere you share: @meiqi on Instagram")
  expect(rendered.text).toContain("reply within 1 business day")
  expect(rendered.html).toContain("&lt;Mei&gt;")
  const bare = (await renderServiceEmail({
    metricName: "Ambassador Application Received",
    profile: { email: "meiqi@example.com" },
    properties: {},
  }))!
  expect(bare.text).not.toMatch(/undefined|Country:|Where you share:/)
})

it("renders the ambassador invitation, decline, and welcome templates", async () => {
  const invited = (await renderServiceEmail({
    metricName: "Ambassador Application Invited",
    profile: { email: "mei@example.com", first_name: "Mei" },
    properties: {
      Country: "US",
      OverviewURL: "https://guiruimatcha.com/us/ambassadors",
      OnboardingURL: "https://guiruimatcha.com/us/ambassadors/join/tok_1",
      PayoutMethod: "PayPal",
    },
  }))!
  expect(invited.subject).toBe("You’re invited to the Guirui ambassador pilot")
  expect(invited.text).toContain("Hi Mei,")
  expect(invited.text).toContain("Complete your ambassador setup: https://guiruimatcha.com/us/ambassadors/join/tok_1")
  expect(invited.text).toContain("Read the program overview: https://guiruimatcha.com/us/ambassadors")

  const invitedFallback = (await renderServiceEmail({
    metricName: "Ambassador Application Invited",
    profile: { email: "mei@example.com", first_name: "Mei" },
    properties: { Country: "US", OverviewURL: "https://guiruimatcha.com/us/ambassadors", PayoutMethod: "PayPal" },
  }))!
  expect(invitedFallback.text).toContain("Your payout email (PayPal)")

  const onboarded = (await renderServiceEmail({
    metricName: "Ambassador Onboarded",
    profile: { email: "cafes@guiruimatcha.com" },
    properties: {
      Name: "Mei Qi",
      Email: "mei@example.com",
      Country: "US",
      Code: "MEI15",
      PayoutEmail: "mei@example.com",
      Notes: "Starter tin shipping address:\nMei Qi\n100 Main St",
      AdminURL: "https://api.example.com/app/ambassadors",
    },
  }))!
  expect(onboarded.subject).toBe("An ambassador completed self-service setup")
  expect(onboarded.text).toContain("Code: MEI15")
  expect(onboarded.text).toContain("100 Main St")

  const declined = (await renderServiceEmail({
    metricName: "Ambassador Application Declined",
    profile: { email: "mei@example.com", first_name: "Mei" },
    properties: {},
  }))!
  expect(declined.subject).toBe("An update on your Guirui ambassador application")
  expect(declined.text).toContain("Hi Mei,")
  expect(declined.text).toContain("aren’t able to add everyone right now")

  const welcomeUs = (await renderServiceEmail({
    metricName: "Ambassador Welcome",
    profile: { email: "mei@example.com", first_name: "<Mei>" },
    properties: {
      Code: "MEI15",
      Country: "US",
      PrimaryLink: "https://guiruimatcha.com/us?ref=MEI15",
      SecondaryLink: "https://guiruimatcha.com/ca?ref=MEI15",
      SecondaryCountryLabel: "Canadian",
      PayoutMethod: "PayPal",
      PayoutThreshold: "US$25",
      PayoutEmail: "mei@example.com",
    },
  }))!
  expect(welcomeUs.subject).toBe("Welcome to the village, <Mei>")
  expect(welcomeUs.text).toContain("Your code: MEI15")
  expect(welcomeUs.text).toContain("W-9 form")
  expect(welcomeUs.html).toContain("&lt;Mei&gt;")

  const welcomeCa = (await renderServiceEmail({
    metricName: "Ambassador Welcome",
    profile: { email: "alex@example.com" },
    properties: {
      Code: "ALEX15",
      Country: "CA",
      PayoutMethod: "Interac e-Transfer",
      PayoutThreshold: "C$35",
    },
  }))!
  expect(welcomeCa.subject).toBe("Welcome to the Guirui ambassador pilot")
  expect(welcomeCa.text).not.toContain("W-9")
  expect(welcomeCa.text).toContain("Interac e-Transfer once you’ve earned C$35")

  const statusEmail = (await renderServiceEmail({
    metricName: "Ambassador Status Link",
    profile: { email: "mei@example.com", first_name: "Mei" },
    properties: { StatusURL: "https://guiruimatcha.com/us/ambassadors/status/tok_1" },
  }))!
  expect(statusEmail.subject).toBe("Your Guirui ambassador status link")
  expect(statusEmail.text).toContain("View your referrals and payouts: https://guiruimatcha.com/us/ambassadors/status/tok_1")
  expect(statusEmail.text).toContain("expires in 24 hours")

  expect(
    await renderServiceEmail({
      metricName: "Ambassador Status Link",
      profile: { email: "mei@example.com" },
      properties: { StatusURL: "javascript:alert(1)" },
    }),
  ).toBeUndefined()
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

it("lays out the wholesale confirmation like the shipping email", async () => {
  const properties = {
    OrderNumber: "GR-AB12CD", CompanyName: "Test Cafe", Currency: "usd", Total: 139,
    Items: [{ ItemName: "07 Ember · 1 kg", VariantName: "1 kg", Quantity: 1 }],
    ShippingAddress: { FirstName: "Ada", Company: "Test Cafe", Address1: "1 Main St", City: "Seattle", Province: "WA", PostalCode: "98101", CountryCode: "us" },
    AccountURL: "https://wholesale.example.com/us/account/orders",
  }
  const placed = await render("Wholesale Order Placed", {
    ...properties, OrderURL: "https://wholesale.example.com/us/account/orders/details/order_01",
  })
  expect(placed).toContain("We’ve received your order for Test Cafe and will email you when it ships.")
  expect(placed).toContain("Order summary\n• 1 × 07 Ember · 1 kg\nOrder number: GR-AB12CD\nTotal: USD\u00a0139.00")
  expect(placed).toContain("Shipping to\nAda\nTest Cafe\n1 Main St\nSeattle, WA 98101\nUnited States")
  expect(placed).toContain("View your order: https://wholesale.example.com/us/account/orders/details/order_01")
  expect(placed).not.toContain("Sign in to wholesale")
  expect(await render("Wholesale Order Placed", properties)).toContain("Sign in to wholesale")
})

it("shows the same prices and totals on both order confirmations", async () => {
  const properties = {
    OrderNumber: "GR-AB12CD", Currency: "usd",
    Items: [{ ItemName: "07 Ember · 1 kg", Quantity: 2, ItemPrice: 139 }],
    Subtotal: 278, ShippingTotal: 13.65, TaxTotal: 0, DiscountTotal: 10, Total: 281.65,
  }
  const summary = [
    "Order summary", "• 2 × 07 Ember · 1 kg — USD 278.00", "Order number: GR-AB12CD", "Subtotal: USD 278.00",
    "Shipping: USD 13.65", "Tax: USD 0.00", "Discount: -USD 10.00", "Total: USD 281.65",
  ].join("\n")
  for (const metricName of ["Placed Order", "Wholesale Order Placed"]) {
    expect((await render(metricName, properties)).replace(/\u00a0/g, " ")).toContain(summary)
  }
})

it("includes Interested in only on wholesale application internal notice email", async () => {
  const received = await render("Wholesale Application Received", {
    CompanyName: "Corner Cafe",
    InquiryTypes: "Wholesale, White label",
  })
  expect(received).not.toContain("Interested in")

  const internal = await render("Wholesale Application Internal Notice", {
    CompanyName: "Corner Cafe",
    ApplicantName: "Mei Lin",
    ApplicantEmail: "mei@example.com",
    InquiryTypes: "Wholesale, White label",
    BusinessType: "cafe",
    Country: "CA",
    ExpectedMonthlyVolume: "5 kg",
    AdminURL: "https://api.example.com/app/companies/comp_1",
  })
  expect(internal).toContain("Interested in: Wholesale, White label")
})

it("uses updated welcome copy on Wholesale Application Approved", async () => {
  const approved = await render("Wholesale Application Approved", {
    CompanyName: "Corner Cafe",
    LoginURL: "https://wholesale.example.com/us/account",
  })
  expect(approved).toContain("Sign in to see wholesale pricing and order a sample box.")
  expect(approved).toContain(
    "Reply to this email with any questions regarding matcha selection, pricing, shipping or just say hi.\nWe'd love to hear from you!"
  )
  expect(approved).not.toContain("You only pay shipping")
})

it("renders the order transfer confirmation with a review link, and nothing without one", async () => {
  const email = await renderServiceEmail({
    metricName: "Order Transfer Requested",
    profile: { email: "buyer@example.com" },
    properties: {
      OrderNumber: 9,
      ConfirmURL: "https://shop.example/us/order/order_1/transfer/tok-1",
    },
  })
  expect(email?.subject).toBe("Confirm adding your order to an account (9)")
  expect(email?.text).toContain("order 9")
  expect(email?.text).toContain("Review the transfer: https://shop.example/us/order/order_1/transfer/tok-1")

  expect(await renderServiceEmail({
    metricName: "Order Transfer Requested",
    profile: { email: "buyer@example.com" },
    properties: { OrderNumber: 9 },
  })).toBeUndefined()
})

it("lists every subscription in the combined started email", async () => {
  const email = await render("Retail Subscriptions Started", {
    Subscriptions: [
      { Reference: "SUB-X", Product: "Matcha", Variant: "30 g Refill", Frequency: "Every 4 weeks", RenewalPrice: "USD 14.00", RenewalDate: "2027-01-08" },
      { Reference: "SUB-X-2", Product: "Hojicha", Variant: "40 g Refill", Frequency: "Every 8 weeks", RenewalPrice: "USD 21.00", RenewalDate: "2027-02-05" },
    ],
  })
  expect(email).toContain("You set up 2 refill subscriptions.")
  expect(email).toContain("Subscription SUB-X")
  expect(email).toContain("Subscription SUB-X-2")
  expect(email).toContain("Product: Matcha / 30 g Refill")
  expect(email).toContain("Renewal price: USD 14.00")
  expect(email).toContain("Next renewal: 2027-02-05")
})

it.each(["Placed Order", "Wholesale Application Approved"])("shows the company address in the footer of %s", async (metricName) => {
  const email = await renderServiceEmail({ metricName, properties: {}, profile: { email: "buyer@example.com" } })
  const address = "1033 Marinaside Cres, Vancouver, B.C. V6Z 3A3, Canada"

  expect(email?.text.endsWith(`Guirui Matcha\n${address}`)).toBe(true)
  expect(email?.html).toContain(address)
})

it.each([
  { label: "USD order", metricName: "Wholesale Order Placed", properties: { Currency: "USD" } },
  { label: "US country", metricName: "Wholesale Application Approved", properties: { Country: "us" } },
])("shows the US address in the footer for $label", async ({ metricName, properties }) => {
  const email = await renderServiceEmail({ metricName, properties, profile: { email: "buyer@example.com" } })
  const usAddress = "2221 Remington Ave, Ontario, CA 91762"

  expect(email?.text.endsWith(`Guirui Matcha\n${usAddress}`)).toBe(true)
  expect(email?.html).toContain(usAddress)
})

it("renders the post-delivery Review Request email with signed review buttons", async () => {
  const email = await renderServiceEmail({
    metricName: "Review Request",
    profile: { email: "buyer@example.com", first_name: "Maya" },
    properties: {
      OrderNumber: "GR-AB12CD",
      Currency: "USD",
      ReviewItems: [
        { Title: "Ceremonial Matcha", ReviewURL: "https://guiruimatcha.com/us/review/tok-1" },
        { Title: "Light-Roast Hojicha", ReviewURL: "https://guiruimatcha.com/us/review/tok-2" },
      ],
    },
  })
  expect(email?.subject).toBe("How was your order?")
  expect(email?.text).not.toContain("GR-AB12CD")
  expect(email?.html).not.toContain("GR-AB12CD")
  expect(email?.text).toContain("Hi Maya,")
  expect(email?.text).toContain("Write a review for Ceremonial Matcha: https://guiruimatcha.com/us/review/tok-1")
  expect(email?.text).toContain("Write a review for Light-Roast Hojicha: https://guiruimatcha.com/us/review/tok-2")
  expect(email?.text).toContain("2221 Remington Ave, Ontario, CA 91762")
})

it.each([
  ["Placed Order", "Thank you for your order"],
  ["Wholesale Order Placed", "Your wholesale order is confirmed"],
  ["Shipped Order", "Your order is on its way"],
  ["Wholesale Order Shipped", "Your wholesale order is on its way"],
  ["Delivered Order", "Your order has arrived"],
  ["Wholesale Order Delivered", "Your wholesale order has arrived"],
  ["Canceled Order", "Your order was canceled (GR-AB12CD)"],
  ["Refunded Order", "Your refund has been issued (GR-AB12CD)"],
  ["Exchange Created", "Your exchange is underway (GR-AB12CD)"],
  ["Claim Created", "An update on your order (GR-AB12CD)"],
])("formats editorial order lifecycle subject for %s", async (metricName, expectedSubject) => {
  const email = await renderServiceEmail({
    metricName,
    properties: { OrderNumber: "GR-AB12CD" },
    profile: { email: "buyer@example.com" },
  })
  expect(email?.subject).toBe(expectedSubject)
})

it.each(["Delivered Order", "Wholesale Order Delivered"])("says what arrived and where for %s", async (metricName) => {
  const delivered = await render(metricName, {
    OrderNumber: "GR-AB12CD",
    ShippingAddress: { FirstName: "Mei", Address1: "1 Main St", City: "Seattle", Province: "WA", PostalCode: "98101", CountryCode: "us" },
    Items: [{ ItemName: "Grove", VariantName: "30 g tin", Quantity: 2 }],
  })
  expect(delivered).toContain("has been delivered")
  expect(delivered).toContain("In this parcel\n• 2 × Grove (30 g tin)\nOrder number: GR-AB12CD")
  expect(delivered).toContain("Delivered to\nMei\n1 Main St\nSeattle, WA 98101\nUnited States")
  expect(delivered).toContain("Can’t find it")
  expect(delivered).not.toMatch(/Shipping to|Track/)
})

it("gives staff what they need to chase a problem parcel", async () => {
  const alert = await render("Shipment Needs Attention", {
    OrderNumber: "GR-AB12CD", CustomerEmail: "buyer@example.com", TrackingNumber: "T1",
    TrackingURL: "https://chitchats.com/tracking/T1", AdminURL: "https://api.example.com/app/orders/order_1",
  })
  expect(alert).toContain("Customer: buyer@example.com")
  expect(alert).toContain("https://chitchats.com/tracking/T1")
  expect(alert).toContain("https://api.example.com/app/orders/order_1")
})

it("tells staff why a label was not bought automatically", async () => {
  const alert = await render("Chit Chats Label Needs Attention", {
    OrderNumber: "GR-AB12CD", CustomerEmail: "buyer@example.com", Reason: "Chasen has no height set.",
    AdminURL: "https://api.example.com/app/orders/order_1",
  })
  expect(alert).toContain("GR-AB12CD")
  expect(alert).toContain("Reason: Chasen has no height set.")
  expect(alert).toContain("https://api.example.com/app/orders/order_1")
})

it("tells staff whether a failed renewal will be tried again", async () => {
  const base = { Reference: "SUB-X", Product: "Matcha", Reason: "Not enough stock", AdminURL: "https://api.example.com/app/subscriptions/renewals/cycle_1" }
  const retrying = await render("Retail Renewal Needs Attention", { ...base, Stopped: false, Attempts: "1 of 6", NextRetry: "2026-12-12 12:55 UTC" })
  expect(retrying).toContain("We’ll try again automatically")
  expect(retrying).toContain("Next try: 2026-12-12 12:55 UTC")
  const stopped = await render("Retail Renewal Needs Attention", { ...base, Stopped: true, Attempts: "6 of 6" })
  expect(stopped).toContain("won’t be tried again")
  expect(stopped).toContain("Reason: Not enough stock")
  expect(stopped).toContain("/app/subscriptions/renewals/cycle_1")
})

it("tells the customer their refill subscription is paused after a failed payment", async () => {
  const email = await renderServiceEmail({
    metricName: "Retail Subscription Paused",
    profile: { email: "buyer@example.com", first_name: "Mei" },
    properties: { AccountURL: "https://shop.example/us/account/subscriptions", Product: "Matcha" },
  })
  expect(email?.subject).toBe("Your Guirui refill subscription is paused")
  expect(email?.text).toContain("We couldn’t process your refill payment, so we canceled that refill and paused your subscription.")
  expect(email?.text).toContain("You haven’t been charged for it.")
  expect(email?.text).toContain("add a new card or choose a saved one in your account, then resume")
  expect(email?.text).toContain("Your next refill will follow your usual schedule.")
  expect(email?.text).toContain("Update your card: https://shop.example/us/account/subscriptions")
  expect(email?.html).toContain('href="https://shop.example/us/account/subscriptions"')
})
