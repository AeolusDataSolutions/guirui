import { toNumber, toOrderFacts } from "../order-facts"
import { buildShipmentPayload, selectLines, toCents, toQuoteRates } from "../payload"
import { normalizeProvince } from "../provinces"
import { line, order, parcel, shipment } from "./fixtures"

const build = (o = order(), selected = [{ id: "item_1", quantity: 2 }], manufacturer = null) =>
  buildShipmentPayload({ order: o, selected, parcel, manufacturer })

describe("normalizeProvince", () => {
  it.each([
    ["ca", "BC", "BC"],
    ["ca", "CA-BC", "BC"],
    ["ca", "british columbia", "BC"],
    ["ca", "Québec", "QC"],
    ["us", "wa", "WA"],
    ["us", "US-WA", "WA"],
    ["us", "Washington", "WA"],
  ])("%s %s -> %s", (country, raw, expected) => {
    expect(normalizeProvince(country, raw)).toBe(expected)
  })

  it("returns null for unknown values and countries", () => {
    expect(normalizeProvince("us", "Narnia")).toBeNull()
    expect(normalizeProvince("ca", "WA")).toBeNull()
    expect(normalizeProvince("mx", "JAL")).toBeNull()
  })
})

describe("toNumber and toOrderFacts", () => {
  it("reads numbers, strings and BigNumber-like values", () => {
    expect(toNumber(3)).toBe(3)
    expect(toNumber("3.5")).toBe(3.5)
    expect(toNumber({ numeric_: 4 })).toBe(4)
    expect(toNumber({ value: "5" })).toBe(5)
    expect(toNumber({ toNumber: () => 6 })).toBe(6)
    expect(toNumber(null)).toBeNaN()
  })

  it("normalizes BigNumber quantities, discounts and fulfilled units", () => {
    const facts = toOrderFacts({
      id: "order_1",
      status: "pending",
      currency_code: "USD",
      email: "a@b.c",
      shipping_address: { country_code: "US", first_name: "A" },
      items: [
        {
          id: "item_1",
          title: "T",
          quantity: { numeric_: 3 },
          unit_price: { value: "40" },
          subtotal: { numeric_: 120 },
          // discount_total includes tax, so it must not be used.
          discount_subtotal: { numeric_: 30 },
          discount_total: { numeric_: 33.9 },
          detail: { fulfilled_quantity: { numeric_: 1 } },
          variant_sku: "S",
          variant: { weight: 100, product: { title: "Prod", shipping_profile: { id: "sp_1" } } },
        },
      ],
    })
    expect(facts.currency_code).toBe("usd")
    expect(facts.address.country_code).toBe("us")
    expect(facts.items[0]).toMatchObject({
      title: "Prod",
      sku: "S",
      quantity: 3,
      unfulfilled: 2,
      paid_unit: 30,
      list_unit: 40,
      weight_g: 100,
      profile_id: "sp_1",
    })
  })
})

describe("buildShipmentPayload", () => {
  it("builds the documented body", () => {
    const body = build()
    expect(body).toMatchObject({
      name: "Ada Buyer",
      address_1: "1 Main St",
      city: "Seattle",
      province_code: "WA",
      postal_code: "98101",
      country_code: "US",
      email: "ada@example.com",
      package_contents: "merchandise",
      value: "60.00",
      value_currency: "usd",
      order_id: "order_1",
      order_store: "other",
      package_type: "parcel",
      weight_unit: "g",
      weight: 250,
      size_unit: "cm",
      size_x: 20,
      size_y: 15,
      size_z: 8,
      postage_type: "unknown",
      ship_date: "today",
    })
    expect(body.line_items).toEqual([
      {
        quantity: 2,
        description: "03 Grove",
        value_amount: "30.00",
        currency_code: "usd",
        hs_tariff_code: "0902109050",
        origin_country: "CN",
        sku_code: "GROVE-30",
        weight: 100,
        weight_unit: "g",
      },
    ])
  })

  it("never sends the buyer's phone", () => {
    const o = order({ address: { ...order().address, phone: "+12065550101" } as never })
    expect(build(o)).not.toHaveProperty("phone")
  })

  it("adds manufacturer fields to tea lines only", () => {
    const manufacturer = {
      contact: "Guirui",
      street: "1 Tea Rd",
      city: "Guiyang",
      province_code: "GZ",
      postal_code: "550000",
      country_code: "CN",
    }
    const o = order({
      items: [line(), line({ id: "item_2", sku: "WHISK", hs_code: "9603.29.8090", unfulfilled: 1, quantity: 1 })],
    })
    const body = build(o, [{ id: "item_1", quantity: 1 }, { id: "item_2", quantity: 1 }], manufacturer as never)
    expect(body.line_items[0].manufacturer_contact).toBe("Guirui")
    expect(body.line_items[0].manufacturer_postal_code).toBe("550000")
    expect(body.line_items[1].manufacturer_contact).toBeUndefined()
  })

  it("declares the list price when the paid price is 0", () => {
    const body = build(order({ items: [line({ paid_unit: 0, list_unit: 35 })] }))
    expect(body.line_items[0].value_amount).toBe("35.00")
    expect(body.value).toBe("70.00")
  })

  it("refuses a line worth 0 with a 0 list price and no customs value", () => {
    expect(() => build(order({ items: [line({ paid_unit: 0, list_unit: 0 })] }))).toThrow(/03 Grove.*price/)
    expect(() => build(order({ items: [line({ paid_unit: 0, list_unit: 0 })] }))).toThrow(/customs value/)
  })

  it("declares the customs value for a free item, not a real price", () => {
    const free = line({ paid_unit: 0, list_unit: 0, customs_unit: 5, quantity: 1, unfulfilled: 1 })
    const body = build(order({ items: [free] }), [{ id: "item_1", quantity: 1 }])
    expect(body.line_items[0].value_amount).toBe("5.00")
    expect(body.value).toBe("5.00")
  })

  it("declares the sample box to the US at 5.00", () => {
    const box = line({
      title: "Free sample box",
      sku: "SAMPLE-BOX",
      hs_code: "0902109050",
      origin_country: "cn",
      paid_unit: 0,
      list_unit: 0,
      customs_unit: 5,
      quantity: 1,
      unfulfilled: 1,
    })
    const body = build(order({ items: [box] }), [{ id: "item_1", quantity: 1 }])
    expect(body.line_items[0]).toMatchObject({
      hs_tariff_code: "0902109050",
      origin_country: "CN",
      value_amount: "5.00",
    })
    expect(body.value).toBe("5.00")
  })

  it("never lets the customs value replace a price paid or listed", () => {
    const paid = build(order({ items: [line({ paid_unit: 30, list_unit: 35, customs_unit: 5 })] }))
    expect(paid.line_items[0].value_amount).toBe("30.00")
    const listed = build(order({ items: [line({ paid_unit: 0, list_unit: 35, customs_unit: 5 })] }))
    expect(listed.line_items[0].value_amount).toBe("35.00")
  })

  it("uses the CAD customs value for a Canadian order", () => {
    const raw = {
      id: "order_1",
      currency_code: "CAD",
      shipping_address: { country_code: "ca" },
      items: [
        {
          id: "item_1",
          quantity: 1,
          unit_price: 0,
          subtotal: 0,
          variant: { product: { metadata: { customs_value: { usd: 5, cad: "7" } } } },
        },
      ],
    }
    expect(toOrderFacts(raw).items[0].customs_unit).toBe(7)
    expect(toOrderFacts({ ...raw, currency_code: "USD" }).items[0].customs_unit).toBe(5)
  })

  it.each([
    ["no metadata", undefined],
    ["null metadata", null],
    ["non-object value", { customs_value: "5" }],
    ["missing currency", { customs_value: { usd: 5 } }],
    ["zero", { customs_value: { cad: 0 } }],
    ["negative", { customs_value: { cad: -1 } }],
    ["not a number", { customs_value: { cad: "abc" } }],
  ])("has no customs value for %s", (_label, metadata) => {
    const facts = toOrderFacts({
      id: "o",
      currency_code: "cad",
      items: [{ id: "i", quantity: 1, variant: { product: { metadata } } }],
    })
    expect(facts.items[0].customs_unit).toBeNull()
  })

  it("names the product when a US line lacks HS code or origin", () => {
    expect(() => build(order({ items: [line({ hs_code: "" })] }))).toThrow(/03 Grove needs an HS code/)
    expect(() => build(order({ items: [line({ origin_country: "" })] }))).toThrow(/03 Grove needs an HS code/)
  })

  it("requires 10 digits for a US HS code once dots are removed", () => {
    expect(() => build(order({ items: [line({ hs_code: "0902.10" })] }))).toThrow(/10 digits/)
  })

  it("does not require customs data for Canada", () => {
    const o = order({
      currency_code: "cad",
      address: { ...order().address, country_code: "ca", province: "BC", postal_code: "V6B 1A1" },
      items: [line({ hs_code: "", origin_country: "" })],
    })
    const body = build(o)
    expect(body.country_code).toBe("CA")
    expect(body.province_code).toBe("BC")
    expect(body.value_currency).toBe("cad")
    expect(body.line_items[0].hs_tariff_code).toBeUndefined()
  })

  it("refuses other countries, canceled orders and other currencies", () => {
    expect(() => build(order({ address: { ...order().address, country_code: "gb" } }))).toThrow(/United States and Canada/)
    expect(() => build(order({ status: "canceled" }))).toThrow(/canceled/)
    expect(() => build(order({ currency_code: "eur" }))).toThrow(/USD or CAD/)
  })

  it("lists every missing address part and unknown provinces", () => {
    const missing = order({ address: { ...order().address, city: "", postal_code: "" } })
    expect(() => build(missing)).toThrow(/city, postal code/)
    expect(() => build(order({ address: { ...order().address, province: "Narnia" } }))).toThrow(/Narnia/)
  })

  it("refuses mixed shipping profiles", () => {
    const o = order({ items: [line(), line({ id: "item_2", profile_id: "sp_2", sku: "B", quantity: 1, unfulfilled: 1 })] })
    expect(() => build(o, [{ id: "item_1", quantity: 1 }, { id: "item_2", quantity: 1 }])).toThrow(/different shipping profiles/)
  })

  it("rejects bad parcels", () => {
    expect(() =>
      buildShipmentPayload({ order: order(), selected: [{ id: "item_1", quantity: 1 }], parcel: { ...parcel, weight_g: 0 }, manufacturer: null }),
    ).toThrow(/above 0/)
  })
})

describe("selectLines", () => {
  const o = order()
  it("refuses unknown, duplicate, too many and fractional quantities", () => {
    expect(() => selectLines(o, [{ id: "nope", quantity: 1 }])).toThrow(/not part/)
    expect(() => selectLines(o, [{ id: "item_1", quantity: 1 }, { id: "item_1", quantity: 1 }])).toThrow(/twice/)
    expect(() => selectLines(o, [{ id: "item_1", quantity: 3 }])).toThrow(/Only 2/)
    expect(() => selectLines(o, [{ id: "item_1", quantity: 1.5 }])).toThrow(/whole number/)
    expect(() => selectLines(o, [])).toThrow(/at least one/)
  })

  it("refuses a line without a SKU", () => {
    expect(() => selectLines(order({ items: [line({ sku: "" })] }), [{ id: "item_1", quantity: 1 }])).toThrow(/no SKU/)
  })
})

describe("toQuoteRates", () => {
  it("sorts cheapest first and shapes rates for the widget", () => {
    const rates = toQuoteRates(
      shipment({
        rates: [
          { postage_type: "b", payment_amount: "12.50", tariff_fee: "1.20", delivery_time_description: "3 days", tracking_type_description: "Full" },
          { postage_type: "a", payment_amount: "9.10", postage_description: "A service" },
          { postage_type: "c", payment_amount: "oops" },
        ],
      }),
    )
    expect(rates).toEqual([
      { postage_type: "a", description: "A service", delivery_time: "", tracking: "", amount_cad: "9.10", tariff_cad: null },
      { postage_type: "b", description: "b", delivery_time: "3 days", tracking: "Full", amount_cad: "12.50", tariff_cad: "1.20" },
    ])
  })

  it("compares money in cents", () => {
    expect(toCents("12.5")).toBe(toCents("12.50"))
  })
})
