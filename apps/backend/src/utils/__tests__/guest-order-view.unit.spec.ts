import {
  buildOrderLinkResponse,
  distinctProductIds,
  GUEST_ORDER_FIELDS,
  hasShipped,
  returnItemsError,
  returnableQuantity,
  toGuestOrderView,
  type GuestOrderInput,
} from "../guest-order-view"

const ORIGINAL_CARRIER = process.env.SHIPPING_CARRIER

beforeEach(() => {
  process.env.SHIPPING_CARRIER = "usps"
})

afterEach(() => {
  if (ORIGINAL_CARRIER === undefined) {
    delete process.env.SHIPPING_CARRIER
  } else {
    process.env.SHIPPING_CARRIER = ORIGINAL_CARRIER
  }
})

const order: GuestOrderInput = {
  id: "order_1",
  display_id: 1042,
  order_code: { code: "GR-7K3M9Q" },
  email: "ada@example.com",
  created_at: "2026-10-01T10:00:00.000Z",
  status: "completed",
  payment_status: "captured",
  fulfillment_status: "shipped",
  currency_code: "usd",
  subtotal: 40,
  shipping_total: "5",
  tax_total: null,
  discount_total: 2,
  total: 43,
  items: [
    {
      id: "item_1",
      product_id: "prod_a",
      product_title: "01 Mist",
      product_handle: "01-mist",
      variant_title: "100g",
      thumbnail: "https://cdn.example.com/mist.jpg",
      quantity: 2,
      unit_price: "20",
      total: 40,
      detail: { fulfilled_quantity: 2, return_requested_quantity: 0 },
    },
    null,
    {
      id: "item_2",
      product_id: "prod_b",
      product_title: "Whisk",
      product_handle: "whisk",
      variant_title: null,
      thumbnail: null,
      quantity: 1,
      unit_price: 0,
      total: 0,
      detail: { fulfilled_quantity: 1, return_requested_quantity: 1 },
    },
  ],
  fulfillments: [
    {
      id: "ful_1",
      shipped_at: "2026-10-03T00:00:00.000Z",
      delivered_at: null,
      canceled_at: null,
      labels: [
        { tracking_number: "9400", tracking_url: "https://track.example.com/9400" },
        null,
      ],
    },
  ],
  shipping_address: {
    first_name: "Ada",
    last_name: "Lovelace",
    address_1: "12 Secret St",
    address_2: "Apt 4",
    city: "Portland",
    province: "OR",
    postal_code: "97201",
    country_code: "us",
    phone: "+15555550100",
  },
}

describe("toGuestOrderView", () => {
  it("maps the order header and status fields without the order id", () => {
    const view = toGuestOrderView(order, { reviewedProductIds: [] })
    expect(view).toMatchObject({
      order_code: "GR-7K3M9Q",
      created_at: "2026-10-01T10:00:00.000Z",
      status: "completed",
      fulfillment_status: "shipped",
      payment_status: "captured",
      currency_code: "usd",
      country_code: "US",
    })
    expect(view).not.toHaveProperty("id")
    expect(view).not.toHaveProperty("display_id")
  })

  it("has a null order code when the order has none", () => {
    const view = toGuestOrderView({ ...order, order_code: null }, { reviewedProductIds: [] })
    expect(view.order_code).toBeNull()
  })

  it("never exposes the order id, email, phone, street lines or payment data", () => {
    const serialized = JSON.stringify(toGuestOrderView(order, { reviewedProductIds: [] }))
    for (const secret of [
      "order_1",
      "ada@example.com",
      "12 Secret St",
      "Apt 4",
      "+15555550100",
      "Lovelace",
      "customer_id",
      "payment_collections",
    ]) {
      expect(serialized).not.toContain(secret)
    }
  })

  it("keeps only the safe shipping address fields and uppercases the country", () => {
    const view = toGuestOrderView(order, { reviewedProductIds: [] })
    expect(view.shipping_address).toEqual({
      first_name: "Ada",
      city: "Portland",
      province: "OR",
      postal_code: "97201",
      country_code: "US",
    })
  })

  it("returns a null shipping address and country when the order has none", () => {
    const view = toGuestOrderView(
      { ...order, shipping_address: null },
      { reviewedProductIds: [] }
    )
    expect(view.shipping_address).toBeNull()
    expect(view.country_code).toBeNull()
  })

  it("maps items with returnable quantity, skipping empty entries and coercing money", () => {
    const view = toGuestOrderView(order, { reviewedProductIds: [] })
    expect(view.items).toEqual([
      {
        id: "item_1",
        product_id: "prod_a",
        product_title: "01 Mist",
        product_handle: "01-mist",
        variant_title: "100g",
        thumbnail: "https://cdn.example.com/mist.jpg",
        quantity: 2,
        unit_price: 20,
        total: 40,
        returnable_quantity: 2,
      },
      {
        id: "item_2",
        product_id: "prod_b",
        product_title: "Whisk",
        product_handle: "whisk",
        variant_title: null,
        thumbnail: null,
        quantity: 1,
        unit_price: 0,
        total: 0,
        returnable_quantity: 0,
      },
    ])
  })

  it("maps fulfillments with ISO dates, drops empty labels and maps tracking links", () => {
    const view = toGuestOrderView(order, { reviewedProductIds: [] })
    expect(view.fulfillments).toEqual([
      {
        id: "ful_1",
        shipped_at: "2026-10-03T00:00:00.000Z",
        delivered_at: null,
        canceled_at: null,
        labels: [
          { tracking_number: "9400", tracking_url: "https://track.example.com/9400" },
        ],
      },
    ])
  })

  it("builds a carrier tracking link from a bare tracking number", () => {
    const view = toGuestOrderView(
      {
        ...order,
        fulfillments: [
          {
            id: "ful_3",
            shipped_at: null,
            delivered_at: null,
            canceled_at: null,
            labels: [{ tracking_number: "9405 536 1234", tracking_url: null }],
          },
        ],
      },
      { reviewedProductIds: [] }
    )
    expect(view.fulfillments[0].labels).toEqual([
      {
        tracking_number: "9405 536 1234",
        tracking_url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9405%20536%201234",
      },
    ])
  })

  it("returns null tracking url for a bare number when no carrier template applies", () => {
    delete process.env.SHIPPING_CARRIER
    const view = toGuestOrderView(
      {
        ...order,
        fulfillments: [
          {
            id: "ful_4",
            shipped_at: null,
            delivered_at: null,
            canceled_at: null,
            labels: [{ tracking_number: "FX123", tracking_url: "not a url" }],
          },
        ],
      },
      { reviewedProductIds: [] }
    )
    expect(view.fulfillments[0].labels).toEqual([
      { tracking_number: "FX123", tracking_url: null },
    ])
  })

  it("accepts Date objects for fulfillment timestamps", () => {
    const view = toGuestOrderView(
      {
        ...order,
        fulfillments: [
          {
            id: "ful_2",
            shipped_at: new Date("2026-10-04T00:00:00.000Z"),
            delivered_at: new Date("2026-10-08T00:00:00.000Z"),
            canceled_at: null,
            labels: [],
          },
        ],
      },
      { reviewedProductIds: [] }
    )
    expect(view.fulfillments[0]).toMatchObject({
      shipped_at: "2026-10-04T00:00:00.000Z",
      delivered_at: "2026-10-08T00:00:00.000Z",
    })
  })

  it("maps totals into a summary with zero for missing values", () => {
    const view = toGuestOrderView(order, { reviewedProductIds: [] })
    expect(view.summary).toEqual({
      subtotal: 40,
      shipping_total: 5,
      tax_total: 0,
      discount_total: 2,
      total: 43,
    })
  })

  it("passes reviewed product ids through without duplicates", () => {
    const view = toGuestOrderView(order, {
      reviewedProductIds: ["prod_a", "prod_a", "prod_b"],
    })
    expect(view.reviewed_product_ids).toEqual(["prod_a", "prod_b"])
  })

  it("handles an order with no items, fulfillments or address", () => {
    const view = toGuestOrderView(
      { ...order, items: null, fulfillments: null, shipping_address: undefined },
      { reviewedProductIds: [] }
    )
    expect(view.items).toEqual([])
    expect(view.fulfillments).toEqual([])
    expect(view.shipping_address).toBeNull()
  })
})

describe("returnableQuantity", () => {
  it("is fulfilled minus return requested", () => {
    expect(
      returnableQuantity({
        id: "i",
        quantity: 5,
        detail: { fulfilled_quantity: 4, return_requested_quantity: 1 },
      })
    ).toBe(3)
  })

  it("is zero when nothing has been fulfilled or everything is already requested", () => {
    expect(returnableQuantity({ id: "i", quantity: 2 })).toBe(0)
    expect(
      returnableQuantity({
        id: "i",
        quantity: 2,
        detail: { fulfilled_quantity: 2, return_requested_quantity: 2 },
      })
    ).toBe(0)
  })

  it("never goes negative and treats an empty entry as zero", () => {
    expect(
      returnableQuantity({
        id: "i",
        quantity: 2,
        detail: { fulfilled_quantity: 1, return_requested_quantity: 3 },
      })
    ).toBe(0)
    expect(returnableQuantity(null)).toBe(0)
  })
})

describe("returnItemsError", () => {
  const shipped: GuestOrderInput = {
    ...order,
    items: [
      {
        id: "item_1",
        quantity: 3,
        detail: { fulfilled_quantity: 3, return_requested_quantity: 1 },
      },
      { id: "item_2", quantity: 1, detail: { fulfilled_quantity: 1, return_requested_quantity: 0 } },
    ],
  }

  it("accepts items within the returnable quantity", () => {
    expect(returnItemsError(shipped, [{ id: "item_1", quantity: 2 }])).toBeNull()
    expect(
      returnItemsError(shipped, [
        { id: "item_1", quantity: 1 },
        { id: "item_2", quantity: 1 },
      ])
    ).toBeNull()
  })

  it("rejects an empty list", () => {
    expect(returnItemsError(shipped, [])).toMatch(/select/i)
  })

  it("rejects an item that does not belong to the order", () => {
    expect(returnItemsError(shipped, [{ id: "item_999", quantity: 1 }])).toMatch(/this order/i)
  })

  it.each([
    ["zero", 0],
    ["negative", -1],
    ["fractional", 1.5],
    ["NaN", Number.NaN],
  ])("rejects a quantity of %s", (_label, quantity) => {
    expect(returnItemsError(shipped, [{ id: "item_2", quantity }])).not.toBeNull()
  })

  it("rejects a quantity above the returnable amount", () => {
    expect(returnItemsError(shipped, [{ id: "item_1", quantity: 3 }])).toMatch(/quantity/i)
  })

  it("rejects the same item twice so quantities cannot be stacked past the limit", () => {
    expect(
      returnItemsError(shipped, [
        { id: "item_1", quantity: 1 },
        { id: "item_1", quantity: 1 },
      ])
    ).toMatch(/more than once/i)
  })
})

describe("hasShipped", () => {
  it("is false when there are no fulfillments", () => {
    expect(hasShipped({ ...order, fulfillments: [] })).toBe(false)
  })

  it("is false when no fulfillment has a shipped_at date", () => {
    expect(
      hasShipped({
        ...order,
        fulfillments: [{ id: "f", shipped_at: null, delivered_at: null, canceled_at: null, labels: [] }],
      })
    ).toBe(false)
  })

  it("is true when any live fulfillment has shipped", () => {
    expect(hasShipped(order)).toBe(true)
  })

  it("ignores a shipped fulfillment that was later canceled", () => {
    expect(
      hasShipped({
        ...order,
        fulfillments: [
          {
            id: "f",
            shipped_at: "2026-10-03T00:00:00.000Z",
            delivered_at: null,
            canceled_at: "2026-10-04T00:00:00.000Z",
            labels: [],
          },
        ],
      })
    ).toBe(false)
  })
})

describe("distinctProductIds", () => {
  it("returns each non-empty product id once, in item order", () => {
    expect(
      distinctProductIds({
        ...order,
        items: [
          { id: "1", product_id: "prod_b", quantity: 1 },
          { id: "2", product_id: null, quantity: 1 },
          { id: "3", product_id: "prod_a", quantity: 1 },
          { id: "4", product_id: "prod_b", quantity: 1 },
          null,
        ],
      })
    ).toEqual(["prod_b", "prod_a"])
  })
})

describe("buildOrderLinkResponse", () => {
  const signReview = (productId: string) => `token-for-${productId}`

  it("returns a review link body with product id and no help-only keys", () => {
    const body = buildOrderLinkResponse({
      link: { kind: "review", productId: "prod_a" },
      order,
      reviewedProductIds: ["prod_a"],
      signReview,
    })
    expect(body).toEqual({
      kind: "review",
      product_id: "prod_a",
      order: expect.objectContaining({ reviewed_product_ids: ["prod_a"] }),
    })
    expect(body).not.toHaveProperty("review_tokens")
    expect(body).not.toHaveProperty("return_shipping_option_id")
  })

  it("returns review tokens and the return option for a shipped help order", () => {
    const body = buildOrderLinkResponse({
      link: { kind: "help" },
      order,
      reviewedProductIds: [],
      signReview,
      returnShippingOptionId: "so_return",
    })
    expect(body).toEqual({
      kind: "help",
      order: expect.any(Object),
      review_tokens: {
        prod_a: "token-for-prod_a",
        prod_b: "token-for-prod_b",
      },
      return_shipping_option_id: "so_return",
    })
    expect(body).not.toHaveProperty("product_id")
  })

  it("returns empty review tokens before anything has shipped", () => {
    const body = buildOrderLinkResponse({
      link: { kind: "help" },
      order: { ...order, fulfillments: [] },
      reviewedProductIds: [],
      signReview,
      returnShippingOptionId: null,
    })
    expect(body).toMatchObject({ review_tokens: {}, return_shipping_option_id: null })
  })

  it("defaults the return option to null", () => {
    const body = buildOrderLinkResponse({
      link: { kind: "help" },
      order,
      reviewedProductIds: [],
      signReview,
    })
    expect(body).toMatchObject({ return_shipping_option_id: null })
  })
})

describe("GUEST_ORDER_FIELDS", () => {
  it("requests item detail so fulfillment and returnable quantities are real", () => {
    expect(GUEST_ORDER_FIELDS).toContain("items.*")
    expect(GUEST_ORDER_FIELDS).toContain("items.detail.*")
    expect(GUEST_ORDER_FIELDS).toContain("fulfillments.labels.*")
  })
})
