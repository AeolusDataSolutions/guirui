import {
  buildReviewRequestPayload,
  isReviewRequestEligible,
  parseReviewDelayDays,
  type ReviewRequestOrder,
} from "../review-request"

const DAY_MS = 86_400_000
const NOW = new Date("2026-12-20T16:00:00Z")

const baseOrder: ReviewRequestOrder = {
  id: "order_retail_1",
  display_id: 42,
  order_code: { code: "GR-AB12CD" },
  email: "buyer@example.com",
  currency_code: "usd",
  canceled_at: null,
  sales_channel: { metadata: { handle: "retail" } },
  shipping_address: { first_name: "Maya", country_code: "us" },
  items: [
    { product_id: "prod_matcha", product_title: "Ceremonial Matcha", title: "Refillable Tin" },
    { product_id: "prod_hojicha", product_title: "Light-Roast Hojicha", title: "30g Refill" },
  ],
  fulfillments: [
    { delivered_at: new Date(NOW.getTime() - 6 * DAY_MS).toISOString(), canceled_at: null },
  ],
}

describe("post-delivery review request helpers", () => {
  const prevSecret = process.env.ORDER_LINK_SECRET
  const prevStorefront = process.env.STOREFRONT_URL

  beforeEach(() => {
    process.env.ORDER_LINK_SECRET = "test-secret-for-review-request-links-32chars"
    process.env.STOREFRONT_URL = "https://guiruimatcha.com"
  })

  afterAll(() => {
    process.env.ORDER_LINK_SECRET = prevSecret
    process.env.STOREFRONT_URL = prevStorefront
  })

  it("parses REVIEW_REQUEST_DELAY_DAYS with safe defaults and bounds", () => {
    expect(parseReviewDelayDays({})).toBe(5)
    expect(parseReviewDelayDays({ REVIEW_REQUEST_DELAY_DAYS: "7" })).toBe(7)
    expect(parseReviewDelayDays({ REVIEW_REQUEST_DELAY_DAYS: "0" })).toBe(5)
    expect(parseReviewDelayDays({ REVIEW_REQUEST_DELAY_DAYS: "90" })).toBe(30)
  })

  it("accepts delivered retail orders past the delay window", () => {
    expect(isReviewRequestEligible(baseOrder, NOW, 5)).toBe(true)
  })

  it("rejects orders delivered too recently, too long ago, canceled, or wholesale", () => {
    const tooRecent: ReviewRequestOrder = {
      ...baseOrder,
      fulfillments: [{ delivered_at: new Date(NOW.getTime() - 3 * DAY_MS).toISOString() }],
    }
    const tooOld: ReviewRequestOrder = {
      ...baseOrder,
      fulfillments: [{ delivered_at: new Date(NOW.getTime() - 40 * DAY_MS).toISOString() }],
    }
    const wholesale: ReviewRequestOrder = {
      ...baseOrder,
      sales_channel: { metadata: { handle: "wholesale" } },
    }
    const canceled: ReviewRequestOrder = {
      ...baseOrder,
      canceled_at: new Date(NOW.getTime() - 7 * DAY_MS).toISOString(),
    }

    expect(isReviewRequestEligible(tooRecent, NOW, 5)).toBe(false)
    expect(isReviewRequestEligible(tooOld, NOW, 5)).toBe(false)
    expect(isReviewRequestEligible(wholesale, NOW, 5)).toBe(false)
    expect(isReviewRequestEligible(canceled, NOW, 5)).toBe(false)
  })

  it("builds signed review links for unreviewed products and skips already-reviewed ones", () => {
    const payload = buildReviewRequestPayload(baseOrder, new Set(["prod_matcha"]))
    expect(payload).not.toBeNull()
    expect(payload?.metricName).toBe("Review Request")
    expect(payload?.uniqueId).toBe("review-request:order_retail_1")
    expect(payload?.profile).toEqual({ email: "buyer@example.com", first_name: "Maya" })
    expect(payload?.properties.OrderNumber).toBe("GR-AB12CD")

    const items = payload?.properties.ReviewItems as { Title: string; ReviewURL: string }[]
    expect(items).toHaveLength(1)
    expect(items[0].Title).toBe("Light-Roast Hojicha")
    expect(items[0].ReviewURL).toMatch(/^https:\/\/guiruimatcha\.com\/us\/review\//)
  })

  it("returns null when every product on the order has already been reviewed", () => {
    const payload = buildReviewRequestPayload(
      baseOrder,
      new Set(["prod_matcha", "prod_hojicha"]),
    )
    expect(payload).toBeNull()
  })
})
