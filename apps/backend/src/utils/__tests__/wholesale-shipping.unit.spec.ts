import {
  hasPaidWholesaleOrder,
  isStandingOrderCart,
  SHIPPING_KINDS,
  WHOLESALE_SHIPPING,
  wholesaleShippingCountry,
  wholesaleShippingKind,
} from "../wholesale-shipping"

const paid = { product: { metadata: {} } }
const sample = { product: { metadata: { kind: "sample" } } }
const order = (items: (typeof paid)[], extra = {}) => ({
  status: "pending",
  sales_channel_id: "sc_w",
  items,
  ...extra,
})

describe("WHOLESALE_SHIPPING", () => {
  it("holds the US ($13.65) and Canada ($15.95) flat carrier amounts", () => {
    expect(WHOLESALE_SHIPPING).toEqual({
      sampleOnly: { usd: 13.65, cad: 15.95 },
      standard: { usd: 13.65, cad: 15.95 },
      freeOver: { usd: 250, cad: 350 },
    })
  })
})

describe("wholesaleShippingCountry", () => {
  it("resolves us vs ca from shipping address or currency fallback", () => {
    expect(wholesaleShippingCountry({ countryCode: "ca", currencyCode: "usd" })).toBe("ca")
    expect(wholesaleShippingCountry({ countryCode: "US", currencyCode: "cad" })).toBe("us")
    expect(wholesaleShippingCountry({ countryCode: null, currencyCode: "cad" })).toBe("ca")
    expect(wholesaleShippingCountry({ countryCode: null, currencyCode: "usd" })).toBe("us")
  })
})

describe("wholesaleShippingKind", () => {
  const kind = (over: Partial<Parameters<typeof wholesaleShippingKind>[0]>) =>
    wholesaleShippingKind({ standingOrder: false, itemTotal: 115, hasPaidOrder: false, ...over })

  it("makes the first paid order a first order", () => {
    expect(kind({})).toBe(SHIPPING_KINDS.firstOrder)
  })

  it("makes later orders standard", () => {
    expect(kind({ hasPaidOrder: true })).toBe(SHIPPING_KINDS.standard)
  })

  it("makes a sample-only cart a sample cart, even for a first order", () => {
    expect(kind({ itemTotal: 0 })).toBe(SHIPPING_KINDS.sampleOnly)
    expect(kind({ itemTotal: 0, hasPaidOrder: true })).toBe(SHIPPING_KINDS.sampleOnly)
  })

  it("lets standing order runs win over everything", () => {
    expect(kind({ standingOrder: true, hasPaidOrder: true })).toBe(SHIPPING_KINDS.standingOrder)
    expect(kind({ standingOrder: true, itemTotal: 0 })).toBe(SHIPPING_KINDS.standingOrder)
  })
})

describe("isStandingOrderCart", () => {
  it("recognizes run and estimate carts", () => {
    expect(isStandingOrderCart({ standing_order_run_id: "r1" })).toBe(true)
    expect(isStandingOrderCart({ standing_order_run_estimate: true })).toBe(true)
  })

  it("ignores other carts, including the buyer's repeat choice", () => {
    expect(isStandingOrderCart(null)).toBe(false)
    expect(isStandingOrderCart({ company_id: "c", standing_order: true })).toBe(false)
  })
})

describe("hasPaidWholesaleOrder", () => {
  it("counts a wholesale order with a paid item", () => {
    expect(hasPaidWholesaleOrder([order([paid])], "sc_w")).toBe(true)
    expect(hasPaidWholesaleOrder([order([sample, paid])], "sc_w")).toBe(true)
  })

  it("does not count sample-only orders", () => {
    expect(hasPaidWholesaleOrder([order([sample])], "sc_w")).toBe(false)
  })

  it("does not count canceled, retail or empty orders", () => {
    expect(hasPaidWholesaleOrder([order([paid], { status: "canceled" })], "sc_w")).toBe(false)
    expect(hasPaidWholesaleOrder([order([paid], { sales_channel_id: "sc_r" })], "sc_w")).toBe(false)
    expect(hasPaidWholesaleOrder([order([])], "sc_w")).toBe(false)
    expect(hasPaidWholesaleOrder([], "sc_w")).toBe(false)
  })
})
