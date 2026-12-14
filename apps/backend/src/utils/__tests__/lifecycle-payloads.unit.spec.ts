import { createHash } from "crypto"
import {
  buildCanceledOrder,
  buildClaimCreated,
  buildDeliveredOrder,
  buildExchangeCreated,
  buildOrderedProducts,
  buildPasswordReset,
  buildPlacedOrder,
  buildRefundedOrder,
  buildRefundedOrders,
  buildReturnReceived,
  buildReturnRequested,
  buildShippedOrder,
  isFirstOrder,
  normalizeCountry,
  orderCommon,
  orderLine,
  redactPayloadForLog,
  resetLifecycleWarningsForTests,
  type LineItem,
  type OrderInput,
} from "../lifecycle-payloads"
import { verifyOrderLink } from "../order-links"

const SECRET = "s".repeat(40)
const STOREFRONT = "https://shop.example.com"

const savedEnv = {
  ORDER_LINK_SECRET: process.env.ORDER_LINK_SECRET,
  STOREFRONT_URL: process.env.STOREFRONT_URL,
  SHIPPING_CARRIER: process.env.SHIPPING_CARRIER,
}

function restoreEnv() {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
}

const tinLine: LineItem = {
  id: "item_tin",
  product_id: "prod_grade05",
  variant_id: "variant_tin",
  variant_sku: "GR-05-T30",
  product_title: "05 Summit",
  variant_title: "30g Tin",
  product_handle: "summit",
  thumbnail: "https://img.example.com/tin.webp",
  quantity: 2,
  unit_price: 24.99,
}

const pouchLine: LineItem = {
  id: "item_pouch",
  product_id: "prod_grade01",
  variant_id: "variant_pouch",
  variant_sku: "GR-01-P100",
  product_title: "01 Mist",
  variant_title: "100g Pouch",
  product_handle: "mist",
  thumbnail: "https://img.example.com/pouch.webp",
  quantity: 1,
  unit_price: 40,
}

const flightLine: LineItem = {
  id: "item_flight",
  product_id: "prod_flight",
  variant_id: "variant_flight",
  variant_sku: "GR-FLIGHT-6X20",
  product_title: "The Fanjingshan Flight",
  variant_title: "Default",
  product_handle: "fanjingshan-flight",
  thumbnail: "https://img.example.com/flight.webp",
  quantity: 1,
  unit_price: 42,
}

describe("orderCommon order number", () => {
  it("uses the public order code when the order has one", () => {
    const props = orderCommon({ id: "order_01", display_id: 1042, order_code: { code: "GR-7K3M9Q" } })
    expect(props.OrderNumber).toBe("GR-7K3M9Q")
  })
})

function makeOrder(overrides: Partial<OrderInput> = {}): OrderInput {
  return {
    id: "order_01",
    display_id: 1042,
    email: "buyer@example.com",
    currency_code: "usd",
    total: 96.5,
    subtotal: 90,
    shipping_total: 8,
    tax_total: 0,
    discount_total: 1.5,
    items: [tinLine, pouchLine],
    shipping_address: {
      first_name: "Ada",
      last_name: "Lovelace",
      address_1: "1 Tea Lane",
      address_2: "Unit 2",
      city: "Portland",
      province: "OR",
      postal_code: "97201",
      country_code: "US",
      phone: "+15555550100",
    },
    billing_address: null,
    ...overrides,
  }
}

function reviewTokenFrom(url: string | undefined): string {
  if (!url) {
    throw new Error("expected a review URL")
  }
  return decodeURIComponent(url.split("/review/")[1])
}

beforeEach(() => {
  process.env.ORDER_LINK_SECRET = SECRET
  process.env.STOREFRONT_URL = `${STOREFRONT}/`
  delete process.env.SHIPPING_CARRIER
  resetLifecycleWarningsForTests()
  jest.spyOn(console, "warn").mockImplementation(() => undefined)
})

afterEach(() => {
  restoreEnv()
  jest.restoreAllMocks()
})

describe("normalizeCountry", () => {
  it("lowercases a two-letter code", () => {
    expect(normalizeCountry("CA")).toBe("ca")
  })

  it("falls back to us when missing, blank or malformed", () => {
    expect(normalizeCountry(null)).toBe("us")
    expect(normalizeCountry(undefined)).toBe("us")
    expect(normalizeCountry("  ")).toBe("us")
    expect(normalizeCountry("usa")).toBe("us")
    expect(normalizeCountry("u1")).toBe("us")
  })
})

describe("orderLine", () => {
  it("returns the shared item line shape with a country-prefixed ProductURL", () => {
    expect(orderLine(tinLine, STOREFRONT, "ca")).toEqual({
      ProductID: "prod_grade05",
      VariantID: "variant_tin",
      SKU: "GR-05-T30",
      ItemName: "05 Summit",
      VariantName: "30g Tin",
      Quantity: 2,
      ItemPrice: 24.99,
      ProductURL: "https://shop.example.com/ca/products/summit",
      ImageURL: "https://img.example.com/tin.webp",
    })
  })

  it("omits ProductURL when the product has no handle", () => {
    const line = orderLine({ ...tinLine, product_handle: null }, STOREFRONT, "us")
    expect(line.ProductURL).toBeUndefined()
    expect(line).not.toHaveProperty("ProductURL")
  })

  it("omits ProductURL and warns once when no storefront base is given", () => {
    const warn = jest.spyOn(console, "warn")
    expect(orderLine(tinLine, undefined, "us").ProductURL).toBeUndefined()
    expect(orderLine(pouchLine, undefined, "us").ProductURL).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("falls back to the line title when there is no product title", () => {
    expect(orderLine({ ...tinLine, product_title: null, title: "Fallback" }, STOREFRONT, "us").ItemName).toBe(
      "Fallback"
    )
  })
})

describe("orderCommon", () => {
  it("carries the order id, display number, currency, lowercase country and a help link", () => {
    const common = orderCommon(makeOrder())
    expect(common).toMatchObject({
      OrderId: "order_01",
      OrderNumber: "#1042",
      Currency: "usd",
      CountryCode: "us",
    })
    expect(common.HelpURL).toMatch(/^https:\/\/shop\.example\.com\/us\/order\/help\/[A-Za-z0-9_-]+$/)
    const helpUrlValue = String(common.HelpURL)
    const link = verifyOrderLink(helpUrlValue.split("/order/help/")[1], { secret: SECRET })
    expect(link).toMatchObject({ kind: "help", orderId: "order_01" })
  })

  it("defaults the country to us when there is no shipping address", () => {
    expect(orderCommon(makeOrder({ shipping_address: null })).CountryCode).toBe("us")
  })

  it("uses the lowercase shipping country code", () => {
    expect(orderCommon(makeOrder({ shipping_address: { country_code: "CA" } })).CountryCode).toBe("ca")
  })

  it("omits HelpURL when ORDER_LINK_SECRET is missing and does not throw", () => {
    delete process.env.ORDER_LINK_SECRET
    const common = orderCommon(makeOrder())
    expect(common).not.toHaveProperty("HelpURL")
    expect(common.OrderId).toBe("order_01")
  })

  it("omits HelpURL when STOREFRONT_URL is unset and does not throw", () => {
    delete process.env.STOREFRONT_URL
    expect(orderCommon(makeOrder())).not.toHaveProperty("HelpURL")
  })

  it("omits HelpURL when the order has no email", () => {
    expect(orderCommon(makeOrder({ email: null }))).not.toHaveProperty("HelpURL")
  })

  it("logs each missing URL input only once", () => {
    delete process.env.ORDER_LINK_SECRET
    const warn = jest.spyOn(console, "warn")
    orderCommon(makeOrder())
    orderCommon(makeOrder({ id: "order_02" }))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).not.toContain("buyer@example.com")
  })
})

describe("buildPlacedOrder", () => {
  it("builds the enriched Placed Order event with a deterministic uniqueId", () => {
    const event = buildPlacedOrder(makeOrder(), { isFirstOrder: true, flightCreditCode: null })

    expect(event.metricName).toBe("Placed Order")
    expect(event.uniqueId).toBe("order_01")
    expect(event.value).toBe(96.5)
    expect(event.profile).toEqual({
      email: "buyer@example.com",
      first_name: "Ada",
      last_name: "Lovelace",
      phone_number: "+15555550100",
    })
    expect(event.properties).toMatchObject({
      OrderId: "order_01",
      OrderNumber: "#1042",
      Currency: "usd",
      CountryCode: "us",
      TotalValue: 96.5,
      Subtotal: 90,
      ShippingTotal: 8,
      TaxTotal: 0,
      DiscountTotal: 1.5,
      ItemCount: 3,
      ItemNames: ["05 Summit", "01 Mist"],
      SKUs: ["GR-05-T30", "GR-01-P100"],
      IsFirstOrder: true,
      ReturnsPolicyURL: `${STOREFRONT}/us/policies/returns`,
      BrewGuideURL: `${STOREFRONT}/us/brew`,
    })
    expect(event.properties.Items).toHaveLength(2)
    expect(event.properties.ShippingAddress).toEqual({
      FirstName: "Ada",
      LastName: "Lovelace",
      Address1: "1 Tea Lane",
      Address2: "Unit 2",
      City: "Portland",
      Province: "OR",
      PostalCode: "97201",
      CountryCode: "US",
    })
  })

  it("passes IsFirstOrder through as false for a repeat customer", () => {
    const event = buildPlacedOrder(makeOrder(), { isFirstOrder: false, flightCreditCode: null })
    expect(event.properties.IsFirstOrder).toBe(false)
  })

  it("prefers item_subtotal over subtotal so shipping is not counted in Subtotal", () => {
    const event = buildPlacedOrder(
      makeOrder({ item_subtotal: 22, subtotal: 37, shipping_total: 15, total: 37 }),
      { isFirstOrder: false, flightCreditCode: null }
    )
    expect(event.properties.Subtotal).toBe(22)
    expect(event.properties.ShippingTotal).toBe(15)
    expect(event.properties.TotalValue).toBe(37)
  })

  it("adds FlightCreditCode only when a code is given", () => {
    const withCode = buildPlacedOrder(makeOrder(), {
      isFirstOrder: true,
      flightCreditCode: "FLIGHT-ABCDEF12",
    })
    const withoutCode = buildPlacedOrder(makeOrder(), { isFirstOrder: true, flightCreditCode: null })
    expect(withCode.properties.FlightCreditCode).toBe("FLIGHT-ABCDEF12")
    expect(withoutCode.properties).not.toHaveProperty("FlightCreditCode")
  })

  it("keeps the existing property names used by current Klaviyo flows", () => {
    const event = buildPlacedOrder(makeOrder(), { isFirstOrder: true, flightCreditCode: null })
    expect(event.properties).toEqual(
      expect.objectContaining({
        OrderId: expect.anything(),
        OrderNumber: expect.anything(),
        Items: expect.any(Array),
        ItemNames: expect.any(Array),
        SKUs: expect.any(Array),
        ItemCount: expect.any(Number),
        Currency: expect.anything(),
        TotalValue: expect.anything(),
      })
    )
  })

  it("handles a guest with no names and no shipping address", () => {
    const event = buildPlacedOrder(
      makeOrder({
        email: "guest@example.com",
        shipping_address: null,
        billing_address: { country_code: "ca" },
      }),
      { isFirstOrder: true, flightCreditCode: null }
    )
    expect(event.profile.first_name).toBeUndefined()
    expect(event.profile.last_name).toBeUndefined()
    expect(event.properties).not.toHaveProperty("ShippingAddress")
    expect(event.properties.CountryCode).toBe("us")
  })

  it("uses billing name and phone when shipping has none", () => {
    const event = buildPlacedOrder(
      makeOrder({
        shipping_address: null,
        billing_address: { first_name: "Grace", last_name: "Hopper", phone: "+15555550199" },
      }),
      { isFirstOrder: true, flightCreditCode: null }
    )
    expect(event.profile).toMatchObject({
      first_name: "Grace",
      last_name: "Hopper",
      phone_number: "+15555550199",
    })
  })

  it("leaves value undefined when the total is not numeric", () => {
    const event = buildPlacedOrder(makeOrder({ total: null }), { isFirstOrder: true, flightCreditCode: null })
    expect(event.value).toBeUndefined()
  })

  it("converts numeric string money fields to numbers", () => {
    const event = buildPlacedOrder(makeOrder({ total: "96.50" }), { isFirstOrder: true, flightCreditCode: null })
    expect(event.value).toBe(96.5)
    expect(event.properties.TotalValue).toBe(96.5)
  })
})

describe("buildOrderedProducts", () => {
  it("emits one Ordered Product event per line with the line total as value", () => {
    const events = buildOrderedProducts(makeOrder())

    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({
      metricName: "Ordered Product",
      profile: { email: "buyer@example.com" },
      uniqueId: "order_01-0",
      value: 49.98,
    })
    expect(events[0].properties).toMatchObject({
      OrderId: "order_01",
      SKU: "GR-05-T30",
      Quantity: 2,
      ProductURL: `${STOREFRONT}/us/products/summit`,
    })
    expect(events[1]).toMatchObject({ uniqueId: "order_01-1", value: 40 })
  })

  it("skips empty item entries when numbering", () => {
    const events = buildOrderedProducts(makeOrder({ items: [null, tinLine] }))
    expect(events).toHaveLength(1)
    expect(events[0].uniqueId).toBe("order_01-0")
  })

  it("returns no events for an order without items", () => {
    expect(buildOrderedProducts(makeOrder({ items: [] }))).toEqual([])
    expect(buildOrderedProducts(makeOrder({ items: null }))).toEqual([])
  })
})

describe("buildCanceledOrder", () => {
  it("builds the Canceled Order event with items and cancel time", () => {
    const event = buildCanceledOrder(makeOrder({ canceled_at: new Date("2026-11-06T10:00:00Z") }))

    expect(event.metricName).toBe("Canceled Order")
    expect(event.uniqueId).toBe("canceled-order_01")
    expect(event.properties).toMatchObject({
      OrderId: "order_01",
      OrderNumber: "#1042",
      CanceledAt: "2026-11-06T10:00:00.000Z",
      ItemNames: ["05 Summit", "01 Mist"],
    })
  })

  it("omits CanceledAt when the order has no cancel time", () => {
    const event = buildCanceledOrder(makeOrder())
    expect(event.properties).not.toHaveProperty("CanceledAt")
  })
})

describe("buildShippedOrder", () => {
  const shippedAt = new Date("2026-11-05T15:00:00Z")
  const tinFulfillment = {
    id: "ful_01",
    shipped_at: shippedAt,
    labels: [{ tracking_number: "9400111", tracking_url: "https://track.example.com/9400111" }],
    items: [{ line_item_id: "item_tin", quantity: 2, sku: "GR-05-T30" }],
  }

  it("builds the Shipped Order event keyed on the fulfillment", () => {
    const event = buildShippedOrder(makeOrder(), tinFulfillment)

    expect(event.metricName).toBe("Shipped Order")
    expect(event.uniqueId).toBe("shipped-ful_01")
    expect(event.properties).toMatchObject({
      FulfillmentId: "ful_01",
      ShippedAt: "2026-11-05T15:00:00.000Z",
      TrackingNumber: "9400111",
      TrackingURL: "https://track.example.com/9400111",
      Tracking: [{ Number: "9400111", URL: "https://track.example.com/9400111" }],
    })
  })

  describe("BrewGuideURL", () => {
    const summitLine: LineItem = {
      ...tinLine,
      product: { metadata: { kind: "matcha", use: ["koicha", "usucha"] } },
    }
    const mistLine: LineItem = {
      ...pouchLine,
      product: { metadata: { kind: "matcha", use: ["latte", "baking"] } },
    }
    const teawareLine: LineItem = {
      id: "item_ware",
      product_id: "prod_ware",
      variant_sku: "GR-WARE",
      product_title: "Whisk and Bowl Set",
      product: { metadata: { kind: "teaware" } },
      quantity: 1,
      unit_price: 30,
    }
    const all = { id: "ful_bg", shipped_at: shippedAt }

    it("gives each item the guide for its own grade", () => {
      const event = buildShippedOrder(
        makeOrder({ items: [summitLine, mistLine, teawareLine] }),
        all
      )
      const items = event.properties.Items as { BrewGuideURL?: string }[]
      expect(items.map((item) => item.BrewGuideURL)).toEqual([
        `${STOREFRONT}/us/brew/koicha`,
        `${STOREFRONT}/us/brew/matcha-latte`,
        `${STOREFRONT}/us/brew`,
      ])
    })

    it("uses the first mappable item for the top-level URL", () => {
      const event = buildShippedOrder(
        makeOrder({ items: [teawareLine, mistLine, summitLine] }),
        all
      )
      expect(event.properties.BrewGuideURL).toBe(`${STOREFRONT}/us/brew/matcha-latte`)
    })

    it("falls back to the hub when nothing maps or metadata is missing", () => {
      const ware = buildShippedOrder(makeOrder({ items: [teawareLine] }), all)
      expect(ware.properties.BrewGuideURL).toBe(`${STOREFRONT}/us/brew`)
      const bare = buildShippedOrder(makeOrder(), all)
      expect(bare.properties.BrewGuideURL).toBe(`${STOREFRONT}/us/brew`)
    })

    it("uses the order country code", () => {
      const event = buildShippedOrder(
        makeOrder({ items: [summitLine], shipping_address: { country_code: "CA" } }),
        all
      )
      expect(event.properties.BrewGuideURL).toBe(`${STOREFRONT}/ca/brew/koicha`)
    })

    it("omits the URLs without throwing when STOREFRONT_URL is missing", () => {
      delete process.env.STOREFRONT_URL
      const event = buildShippedOrder(makeOrder({ items: [summitLine] }), all)
      expect(event.properties).not.toHaveProperty("BrewGuideURL")
      const items = event.properties.Items as Record<string, unknown>[]
      expect(items[0]).not.toHaveProperty("BrewGuideURL")
    })
  })

  it("estimates US delivery as 3 to 5 business days after shipping", () => {
    // 2026-11-05 is a Thursday. +3 business days is Tuesday 2026-11-10, +5 is Thursday 2026-11-12.
    const event = buildShippedOrder(makeOrder(), tinFulfillment)
    expect(event.properties).toMatchObject({
      EstimatedDeliveryFrom: "2026-11-10",
      EstimatedDeliveryTo: "2026-11-12",
    })
  })

  it("estimates other countries as 5 to 8 business days", () => {
    const event = buildShippedOrder(
      makeOrder({ shipping_address: { country_code: "CA" } }),
      tinFulfillment
    )
    expect(event.properties).toMatchObject({
      CountryCode: "ca",
      EstimatedDeliveryFrom: "2026-11-12",
      EstimatedDeliveryTo: "2026-11-17",
    })
  })

  it("uses the current time when shipped_at is missing", () => {
    const now = new Date("2026-11-05T15:00:00Z")
    const event = buildShippedOrder(makeOrder(), { ...tinFulfillment, shipped_at: null }, now)
    expect(event.properties.ShippedAt).toBe("2026-11-05T15:00:00.000Z")
    expect(event.properties.EstimatedDeliveryFrom).toBe("2026-11-10")
  })

  it("builds tracking from the carrier template when the label has no tracking_url", () => {
    process.env.SHIPPING_CARRIER = "usps"
    const event = buildShippedOrder(makeOrder(), {
      ...tinFulfillment,
      labels: [{ tracking_number: "9400 111", tracking_url: null }],
    })
    expect(event.properties.TrackingURL).toBe(
      "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400%20111"
    )
  })

  it("omits tracking keys when the fulfillment has no labels", () => {
    const event = buildShippedOrder(makeOrder(), { ...tinFulfillment, labels: [] })
    expect(event.properties.Tracking).toEqual([])
    expect(event.properties).not.toHaveProperty("TrackingNumber")
    expect(event.properties).not.toHaveProperty("TrackingURL")
  })

  it("lists only the items in the fulfillment when it has items", () => {
    const event = buildShippedOrder(makeOrder(), tinFulfillment)
    const items = event.properties.Items as Array<Record<string, unknown>>
    expect(items).toHaveLength(1)
    expect(items[0]).toEqual({
      ProductID: "prod_grade05",
      ItemName: "05 Summit",
      VariantName: "30g Tin",
      SKU: "GR-05-T30",
      Quantity: 2,
      ImageURL: "https://img.example.com/tin.webp",
      ProductURL: `${STOREFRONT}/us/products/summit`,
      ReviewURL: expect.stringMatching(/\/us\/review\/.+/),
      BrewGuideURL: `${STOREFRONT}/us/brew`,
    })
  })

  it("lists all order items when the fulfillment has no items", () => {
    const event = buildShippedOrder(makeOrder(), { ...tinFulfillment, items: [] })
    const items = event.properties.Items as Array<Record<string, unknown>>
    expect(items.map((i) => i.SKU)).toEqual(["GR-05-T30", "GR-01-P100"])
  })

  it("issues one review link per distinct product and it verifies for that product", () => {
    const order = makeOrder({
      items: [tinLine, { ...tinLine, id: "item_tin_2", quantity: 1 }],
    })
    const event = buildShippedOrder(order, {
      ...tinFulfillment,
      items: [],
    })
    const items = event.properties.Items as Array<{ ReviewURL?: string }>
    expect(items).toHaveLength(2)
    expect(items[0].ReviewURL).toBe(items[1].ReviewURL)

    const link = verifyOrderLink(reviewTokenFrom(items[0].ReviewURL), { secret: SECRET })
    expect(link).toMatchObject({ kind: "review", orderId: "order_01", productId: "prod_grade05" })
  })

  it("flags tins, pouches and the flight, and sets the review delay", () => {
    const tinOnly = buildShippedOrder(makeOrder(), tinFulfillment)
    expect(tinOnly.properties).toMatchObject({
      IsFlight: false,
      HasTin: true,
      HasPouch: false,
      ReviewDelayDays: 14,
    })

    const pouch = buildShippedOrder(makeOrder(), {
      ...tinFulfillment,
      items: [{ line_item_id: "item_pouch", quantity: 1, sku: "GR-01-P100" }],
    })
    expect(pouch.properties).toMatchObject({ HasTin: false, HasPouch: true })

    // Kits: Ritual Starter holds a tin; Tin + Refill holds a tin and a pouch.
    const kitLine = (sku: string): LineItem => ({
      ...flightLine,
      id: "item_kit",
      product_id: "prod_kit",
      variant_sku: sku,
      product_title: "Kit",
    })
    const ritual = buildShippedOrder(makeOrder({ items: [kitLine("GR-KIT-RS-M03")] }), {
      ...tinFulfillment,
      items: [{ line_item_id: "item_kit", quantity: 1, sku: "GR-KIT-RS-M03" }],
    })
    expect(ritual.properties).toMatchObject({ HasTin: true, HasPouch: false })

    const refill = buildShippedOrder(makeOrder({ items: [kitLine("GR-KIT-TR-M03")] }), {
      ...tinFulfillment,
      items: [{ line_item_id: "item_kit", quantity: 1, sku: "GR-KIT-TR-M03" }],
    })
    expect(refill.properties).toMatchObject({ HasTin: true, HasPouch: true })

    const flight = buildShippedOrder(makeOrder({ items: [flightLine] }), {
      ...tinFulfillment,
      items: [{ line_item_id: "item_flight", quantity: 1, sku: "GR-FLIGHT-6X20" }],
    })
    expect(flight.properties).toMatchObject({ IsFlight: true, ReviewDelayDays: 7 })
  })

  it.each([
    ["GR-CM-T30", true, false],
    ["GR-HJ-T30", true, false],
    ["GR-CM-S12", false, true],
    ["GR-HJ-S12", false, true],
    ["GR-SET-RP", false, false],
    ["GR-WHISK", false, false],
    ["GR-M03-1KG", false, false],
  ])("flags the shipping format for %s", (sku, hasTin, hasSticks) => {
    const item = { ...tinLine, variant_sku: sku }
    const event = buildShippedOrder(makeOrder({ items: [item] }), {
      ...tinFulfillment,
      items: [{ line_item_id: item.id, quantity: 1, sku }],
    })
    expect(event.properties).toMatchObject({
      IsFlight: false,
      HasTin: hasTin,
      HasPouch: false,
      HasSticks: hasSticks,
    })
  })

  it("omits ReviewURL when ORDER_LINK_SECRET is missing and still builds the event", () => {
    delete process.env.ORDER_LINK_SECRET
    const event = buildShippedOrder(makeOrder(), tinFulfillment)
    const items = event.properties.Items as Array<Record<string, unknown>>
    expect(items[0]).not.toHaveProperty("ReviewURL")
    expect(event.uniqueId).toBe("shipped-ful_01")
  })
})

describe("buildDeliveredOrder", () => {
  it("builds the Delivered Order event with the delivery time", () => {
    const event = buildDeliveredOrder(makeOrder(), {
      id: "ful_09",
      shipped_at: new Date("2026-11-05T15:00:00Z"),
      delivered_at: new Date("2026-11-09T12:00:00Z"),
      items: [{ line_item_id: "item_pouch", quantity: 1, sku: "GR-01-P100" }],
    })

    expect(event.metricName).toBe("Delivered Order")
    expect(event.uniqueId).toBe("delivered-ful_09")
    expect(event.properties).toMatchObject({
      FulfillmentId: "ful_09",
      DeliveredAt: "2026-11-09T12:00:00.000Z",
      HasPouch: true,
      HasTin: false,
      IsFlight: false,
    })
    expect(event.properties.Items).toHaveLength(1)
  })

  it("carries per-item and top-level BrewGuideURL", () => {
    const hojicha: LineItem = {
      ...pouchLine,
      product: { metadata: { kind: "hojicha", use: ["latte"] } },
    }
    const ware: LineItem = { ...tinLine, product: { metadata: { kind: "teaware" } } }
    const event = buildDeliveredOrder(makeOrder({ items: [ware, hojicha] }), {
      id: "ful_11",
    })
    expect(event.properties.BrewGuideURL).toBe(`${STOREFRONT}/us/brew/hojicha-latte`)
    const items = event.properties.Items as { BrewGuideURL?: string }[]
    expect(items.map((item) => item.BrewGuideURL)).toEqual([
      `${STOREFRONT}/us/brew`,
      `${STOREFRONT}/us/brew/hojicha-latte`,
    ])
  })

  it("falls back to the brew hub when nothing maps", () => {
    const event = buildDeliveredOrder(makeOrder(), { id: "ful_12" })
    expect(event.properties.BrewGuideURL).toBe(`${STOREFRONT}/us/brew`)
  })

  it("uses the current time when delivered_at is missing", () => {
    const now = new Date("2026-11-09T08:00:00Z")
    const event = buildDeliveredOrder(makeOrder(), { id: "ful_10", delivered_at: null }, now)
    expect(event.properties.DeliveredAt).toBe("2026-11-09T08:00:00.000Z")
  })
})

describe("return builders", () => {
  const ret = {
    id: "ret_01",
    requested_at: new Date("2026-11-07T09:00:00Z"),
    received_at: new Date("2026-11-12T09:00:00Z"),
    items: [
      { quantity: 1, reason: { label: "Changed my mind" }, item: tinLine },
      { quantity: 1, reason: null, item: null },
    ],
  }

  it("builds Return Requested with item reasons", () => {
    const event = buildReturnRequested(makeOrder(), ret)

    expect(event.metricName).toBe("Return Requested")
    expect(event.uniqueId).toBe("return-requested-ret_01")
    expect(event.properties).toMatchObject({
      ReturnId: "ret_01",
      ReturnRequestedAt: "2026-11-07T09:00:00.000Z",
      ReturnItems: [
        { ItemName: "05 Summit", SKU: "GR-05-T30", Quantity: 1, Reason: "Changed my mind" },
        { Quantity: 1 },
      ],
    })
  })

  it("builds Return Received with the receive time", () => {
    const event = buildReturnReceived(makeOrder(), ret)

    expect(event.metricName).toBe("Return Received")
    expect(event.uniqueId).toBe("return-received-ret_01")
    expect(event.properties).toMatchObject({
      ReturnId: "ret_01",
      ReceivedAt: "2026-11-12T09:00:00.000Z",
    })
  })

  it("handles a return with no items", () => {
    const event = buildReturnRequested(makeOrder(), { id: "ret_02", items: null })
    expect(event.properties.ReturnItems).toEqual([])
    expect(event.properties).not.toHaveProperty("ReturnRequestedAt")
  })
})

describe("buildRefundedOrder", () => {
  it("builds Refunded Order keyed on the refund id", () => {
    const event = buildRefundedOrder(makeOrder(), { id: "refund_01", amount: "12.5" })

    expect(event.metricName).toBe("Refunded Order")
    expect(event.uniqueId).toBe("refunded-refund_01")
    expect(event.value).toBe(12.5)
    expect(event.properties).toMatchObject({ OrderId: "order_01", RefundAmount: 12.5 })
  })

  it("adds RefundedAt when the refund has a created_at", () => {
    const event = buildRefundedOrder(makeOrder(), {
      id: "refund_02",
      amount: 5,
      created_at: new Date("2026-11-08T00:00:00Z"),
    })
    expect(event.properties.RefundedAt).toBe("2026-11-08T00:00:00.000Z")
  })
})

describe("exchange and claim builders", () => {
  it("builds Exchange Created with the new items", () => {
    const event = buildExchangeCreated(makeOrder(), {
      id: "exch_01",
      additional_items: [{ quantity: 1, item: pouchLine }, { quantity: 2, item: null }],
    })

    expect(event.metricName).toBe("Exchange Created")
    expect(event.uniqueId).toBe("exchange-exch_01")
    expect(event.properties).toMatchObject({
      ExchangeId: "exch_01",
      ExchangeItems: [{ ItemName: "01 Mist", SKU: "GR-01-P100", Quantity: 1 }, { Quantity: 2 }],
    })
  })

  it("builds Claim Created with the claim type and reasons", () => {
    const event = buildClaimCreated(makeOrder(), {
      id: "claim_01",
      type: "replace",
      claim_items: [{ quantity: 1, reason: "DAMAGED", item: tinLine }],
    })

    expect(event.metricName).toBe("Claim Created")
    expect(event.uniqueId).toBe("claim-claim_01")
    expect(event.properties).toMatchObject({
      ClaimId: "claim_01",
      ClaimType: "replace",
      ClaimItems: [{ ItemName: "05 Summit", SKU: "GR-05-T30", Quantity: 1, Reason: "DAMAGED" }],
    })
  })
})

describe("buildPasswordReset", () => {
  const token = "eyJhbGciOiJIUzI1NiJ9.payload+/=signature"

  it("builds the reset link with the token encoded and the email kept out of the URL", () => {
    const event = buildPasswordReset({
      email: "buyer@example.com",
      token,
      countryCode: "CA",
    })

    expect(event.metricName).toBe("Requested Password Reset")
    expect(event.profile).toEqual({ email: "buyer@example.com" })
    expect(event.properties.ResetURL).toBe(
      `${STOREFRONT}/ca/reset-password?token=${encodeURIComponent(token)}`
    )
    expect(String(event.properties.ResetURL)).not.toContain("buyer%40example.com")
    expect(String(event.properties.ResetURL)).not.toContain("buyer@example.com")
    expect(event.properties.ExpiresInMinutes).toBe(15)
  })

  it("builds a wholesale reset link on the wholesale host", () => {
    const savedWholesale = process.env.WHOLESALE_URL
    process.env.WHOLESALE_URL = "https://wholesale.example.com"
    try {
      const payload = buildPasswordReset({
        email: "a@b.co",
        token: "tok",
        countryCode: "ca",
        audience: "wholesale",
      })
      expect(payload.properties.ResetURL).toBe(
        "https://wholesale.example.com/ca/reset-password?token=tok"
      )
    } finally {
      if (savedWholesale === undefined) {
        delete process.env.WHOLESALE_URL
      } else {
        process.env.WHOLESALE_URL = savedWholesale
      }
    }
  })

  it("omits the wholesale reset link when WHOLESALE_URL is unset", () => {
    const savedWholesale = process.env.WHOLESALE_URL
    delete process.env.WHOLESALE_URL
    try {
      const payload = buildPasswordReset({
        email: "a@b.co",
        token: "tok",
        audience: "wholesale",
      })
      expect(payload.properties).not.toHaveProperty("ResetURL")
    } finally {
      if (savedWholesale !== undefined) {
        process.env.WHOLESALE_URL = savedWholesale
      }
    }
  })

  it("keeps the retail link when no audience is given", () => {
    const savedWholesale = process.env.WHOLESALE_URL
    process.env.WHOLESALE_URL = "https://wholesale.example.com"
    try {
      const payload = buildPasswordReset({ email: "a@b.co", token: "tok", countryCode: "ca" })
      expect(payload.properties.ResetURL).toBe(`${STOREFRONT}/ca/reset-password?token=tok`)
    } finally {
      if (savedWholesale === undefined) {
        delete process.env.WHOLESALE_URL
      } else {
        process.env.WHOLESALE_URL = savedWholesale
      }
    }
  })

  it("derives a stable uniqueId from the token hash", () => {
    const expected = createHash("sha256").update(token).digest("hex").slice(0, 16)
    const event = buildPasswordReset({ email: "buyer@example.com", token })
    expect(event.uniqueId).toBe(`password-reset-${expected}`)
    expect(buildPasswordReset({ email: "buyer@example.com", token }).uniqueId).toBe(event.uniqueId)
  })

  it("defaults the country to us", () => {
    const event = buildPasswordReset({ email: "buyer@example.com", token, countryCode: null })
    expect(event.properties.ResetURL).toBe(`${STOREFRONT}/us/reset-password?token=${encodeURIComponent(token)}`)
    expect(event.properties.CountryCode).toBe("us")
  })

  it("omits ResetURL and does not throw when STOREFRONT_URL is unset", () => {
    delete process.env.STOREFRONT_URL
    const event = buildPasswordReset({ email: "buyer@example.com", token })
    expect(event.properties).not.toHaveProperty("ResetURL")
    expect(event.uniqueId).toMatch(/^password-reset-[0-9a-f]{16}$/)
  })
})

describe("redactPayloadForLog", () => {
  it("replaces the profile email with its hash and removes link tokens", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.payload~sig"
    const event = buildPasswordReset({ email: "buyer@example.com", token })
    const redacted = redactPayloadForLog(event)
    const text = JSON.stringify(redacted)

    expect(text).not.toContain("buyer@example.com")
    expect(text).not.toContain(token)
    expect(redacted).toMatchObject({
      metricName: "Requested Password Reset",
      uniqueId: event.uniqueId,
      profile: { email: expect.stringMatching(/^[0-9a-f]{16}$/) },
      properties: { ResetURL: "[redacted]", CountryCode: "us", ExpiresInMinutes: 15 },
    })
  })

  it("redacts review links inside nested item lists", () => {
    const event = buildShippedOrder(makeOrder(), {
      id: "ful_01",
      shipped_at: new Date("2026-11-05T15:00:00Z"),
      items: [{ line_item_id: "item_tin", quantity: 2 }],
    })
    const text = JSON.stringify(redactPayloadForLog(event))
    expect(text).not.toContain("/review/")
    expect(text).toContain("Summit")
  })

  it("leaves ordinary values untouched", () => {
    const event = buildCanceledOrder(makeOrder())
    const redacted = redactPayloadForLog(event)
    expect(redacted.properties).toMatchObject({ OrderId: "order_01", OrderNumber: "#1042" })
  })
})

describe("buildRefundedOrders", () => {
  it("builds one event per refund, each keyed on its own refund id", () => {
    const events = buildRefundedOrders(makeOrder(), [
      { id: "refund_a", amount: "10", created_at: "2026-11-02T00:00:00.000Z" },
      { id: "refund_b", amount: "4.25", created_at: "2026-11-05T00:00:00.000Z" },
    ])

    expect(events.map((event) => event.uniqueId)).toEqual(["refunded-refund_a", "refunded-refund_b"])
    expect(events.map((event) => event.properties)).toEqual([
      expect.objectContaining({ RefundId: "refund_a", RefundAmount: 10, RefundedAt: "2026-11-02T00:00:00.000Z" }),
      expect.objectContaining({ RefundId: "refund_b", RefundAmount: 4.25, RefundedAt: "2026-11-05T00:00:00.000Z" }),
    ])
  })

  it("keeps an older refund labelled as itself when a newer one exists", () => {
    const [older] = buildRefundedOrders(makeOrder(), [
      { id: "refund_old", amount: "7" },
      { id: "refund_new", amount: "9" },
    ])
    expect(older.uniqueId).toBe("refunded-refund_old")
    expect(older.value).toBe(7)
  })

  it("returns no events when the payment has no refunds", () => {
    expect(buildRefundedOrders(makeOrder(), [])).toEqual([])
  })
})

describe("isFirstOrder", () => {
  const THIS_ORDER = { id: "order_new", created_at: "2026-11-05T10:00:00.000Z" }

  it("is true when this is the only order for the email", () => {
    expect(isFirstOrder(THIS_ORDER, [{ id: "order_new", created_at: THIS_ORDER.created_at }])).toBe(true)
  })

  it("is true when the email has no orders at all in the list", () => {
    expect(isFirstOrder(THIS_ORDER, [])).toBe(true)
  })

  it("is false when an earlier non-draft order shares the email", () => {
    expect(
      isFirstOrder(THIS_ORDER, [
        { id: "order_old", created_at: "2026-11-01T10:00:00.000Z", is_draft_order: false },
      ])
    ).toBe(false)
  })

  it("ignores an earlier draft order", () => {
    expect(
      isFirstOrder(THIS_ORDER, [
        { id: "draft_old", created_at: "2026-11-01T10:00:00.000Z", is_draft_order: true },
      ])
    ).toBe(true)
  })

  it("ignores a later order, so a newer purchase never makes an older one a repeat", () => {
    const older = { id: "order_old", created_at: "2026-11-01T10:00:00.000Z" }
    expect(
      isFirstOrder(older, [{ id: "order_new", created_at: THIS_ORDER.created_at, is_draft_order: false }])
    ).toBe(true)
  })

  it("does not count an order created at the same instant", () => {
    expect(
      isFirstOrder(THIS_ORDER, [{ id: "order_twin", created_at: THIS_ORDER.created_at, is_draft_order: false }])
    ).toBe(true)
  })

  it("treats a same-email order with a null is_draft_order as a real order", () => {
    expect(
      isFirstOrder(THIS_ORDER, [{ id: "order_old", created_at: "2026-11-01T10:00:00.000Z", is_draft_order: null }])
    ).toBe(false)
  })

  it("does not count this order itself", () => {
    expect(isFirstOrder(THIS_ORDER, [{ id: "order_new", created_at: "2026-11-01T00:00:00.000Z" }])).toBe(true)
  })

  it("errs toward not-first when either timestamp is missing", () => {
    expect(isFirstOrder({ id: "order_new" }, [{ id: "order_old", created_at: "2026-11-01T00:00:00.000Z" }])).toBe(false)
    expect(isFirstOrder(THIS_ORDER, [{ id: "order_old" }])).toBe(false)
  })
})

describe("redactPayloadForLog free text", () => {
  it("removes review body, private feedback and help notes from the log copy", () => {
    const redacted = redactPayloadForLog({
      metricName: "Submitted Review",
      profile: { email: "buyer@example.com" },
      properties: { Body: "great tea", PrivateFeedback: "send a replacement", Title: "Smooth" },
      uniqueId: "review-submitted-prev_1",
    })
    const text = JSON.stringify(redacted)
    expect(text).not.toContain("great tea")
    expect(text).not.toContain("send a replacement")
    expect(text).toContain("Smooth")
  })
})
