import {
  checkReviewEligibility,
  toEligibilityOrder,
  type EligibilityInput,
  type EligibilityOrder,
} from "../utils/eligibility"
import { emailHash, type VerifiedOrderLink } from "../../../utils/order-links"

const EMAIL = "Buyer@Example.com"

const shippedFulfillment = { shipped_at: new Date("2026-11-02T00:00:00Z"), canceled_at: null }

const order: EligibilityOrder = {
  id: "order_1",
  email: EMAIL,
  customer_id: null,
  status: "completed",
  canceled_at: null,
  items: [
    { product_id: "prod_a", variant_id: "variant_a" },
    { product_id: "prod_b", variant_id: "variant_b" },
  ],
  fulfillments: [shippedFulfillment],
}

function reviewLink(overrides: Partial<{ orderId: string; productId: string; emailHash: string }> = {}): VerifiedOrderLink {
  return {
    kind: "review",
    orderId: overrides.orderId ?? "order_1",
    productId: overrides.productId ?? "prod_a",
    emailHash: overrides.emailHash ?? emailHash(EMAIL),
    expiresAt: new Date("2030-01-01T00:00:00Z"),
  }
}

function tokenInput(
  link: VerifiedOrderLink,
  extra: Partial<EligibilityInput> = {}
): EligibilityInput {
  return {
    order,
    productId: "prod_a",
    auth: { kind: "token", link },
    existing: false,
    ...extra,
  }
}

describe("checkReviewEligibility with a review token", () => {
  it("accepts a matching token for a product in the order", () => {
    expect(checkReviewEligibility(tokenInput(reviewLink()))).toEqual({
      ok: true,
      variantId: "variant_a",
      verifiedPurchase: true,
    })
  })

  it("accepts an email that differs only in case and whitespace", () => {
    const input = tokenInput(reviewLink(), {
      order: { ...order, email: "  buyer@example.com " },
    })
    expect(checkReviewEligibility(input).ok).toBe(true)
  })

  it("rejects a help token with 400", () => {
    const link = { kind: "help", orderId: "order_1", emailHash: emailHash(EMAIL), expiresAt: new Date() } as VerifiedOrderLink
    const result = checkReviewEligibility(tokenInput(link))
    expect(result).toMatchObject({ ok: false, status: 400 })
  })

  it("rejects a token for a different order with 403", () => {
    const result = checkReviewEligibility(tokenInput(reviewLink({ orderId: "order_2" })))
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects a token whose email hash does not match the order email with 403", () => {
    const wrongEmail = reviewLink({ emailHash: emailHash("someone@else.com") })
    const result = checkReviewEligibility(tokenInput(wrongEmail))
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects a token issued for a different product than the one submitted with 403", () => {
    const result = checkReviewEligibility(
      tokenInput(reviewLink({ productId: "prod_b" }), { productId: "prod_a" })
    )
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects a product that is not in the order with 403", () => {
    const link = reviewLink({ productId: "prod_z" })
    const result = checkReviewEligibility(tokenInput(link, { productId: "prod_z" }))
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("returns 409 when a review already exists for this order and product", () => {
    const result = checkReviewEligibility(tokenInput(reviewLink(), { existing: true }))
    expect(result).toMatchObject({ ok: false, status: 409 })
  })

  it("gives a reason for each failure", () => {
    const result = checkReviewEligibility(tokenInput(reviewLink({ orderId: "order_2" })))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(typeof result.reason).toBe("string")
      expect(result.reason.length).toBeGreaterThan(0)
    }
  })
})

describe("checkReviewEligibility with customer auth", () => {
  const ownedOrder = { ...order, customer_id: "cus_1" }

  it("accepts the owner for a product in the order", () => {
    const result = checkReviewEligibility({
      order: ownedOrder,
      productId: "prod_b",
      auth: { kind: "customer", customerId: "cus_1" },
      existing: false,
    })
    expect(result).toEqual({ ok: true, variantId: "variant_b", verifiedPurchase: true })
  })

  it("rejects a customer who does not own the order with 403", () => {
    const result = checkReviewEligibility({
      order: ownedOrder,
      productId: "prod_a",
      auth: { kind: "customer", customerId: "cus_2" },
      existing: false,
    })
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects a logged-in customer on a guest order (no customer_id) with 403", () => {
    const result = checkReviewEligibility({
      order: { ...order, customer_id: null },
      productId: "prod_a",
      auth: { kind: "customer", customerId: "cus_1" },
      existing: false,
    })
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects an owner reviewing a product not in the order with 403", () => {
    const result = checkReviewEligibility({
      order: ownedOrder,
      productId: "prod_z",
      auth: { kind: "customer", customerId: "cus_1" },
      existing: false,
    })
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("returns 409 for a duplicate even for the owner", () => {
    const result = checkReviewEligibility({
      order: ownedOrder,
      productId: "prod_a",
      auth: { kind: "customer", customerId: "cus_1" },
      existing: true,
    })
    expect(result).toMatchObject({ ok: false, status: 409 })
  })
})

describe("checkReviewEligibility order state", () => {
  const ownedOrder = { ...order, customer_id: "cus_1" }
  const customerInput = (overrides: Partial<EligibilityOrder>): EligibilityInput => ({
    order: { ...ownedOrder, ...overrides },
    productId: "prod_a",
    auth: { kind: "customer", customerId: "cus_1" },
    existing: false,
  })

  it("rejects a canceled order (status canceled) with 403", () => {
    const result = checkReviewEligibility(customerInput({ status: "canceled" }))
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects an order with canceled_at set even when it shipped with 403", () => {
    const result = checkReviewEligibility(
      customerInput({ canceled_at: new Date("2026-11-03T00:00:00Z") })
    )
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects an order that has not shipped with 403", () => {
    const result = checkReviewEligibility(
      customerInput({ fulfillments: [{ shipped_at: null, canceled_at: null }] })
    )
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects an order with no fulfillments with 403", () => {
    expect(checkReviewEligibility(customerInput({ fulfillments: [] }))).toMatchObject({
      ok: false,
      status: 403,
    })
  })

  it("does not count a shipped fulfillment that was canceled with 403", () => {
    const result = checkReviewEligibility(
      customerInput({
        fulfillments: [
          { shipped_at: new Date("2026-11-02T00:00:00Z"), canceled_at: new Date("2026-11-03T00:00:00Z") },
        ],
      })
    )
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("accepts when one shipped fulfillment is live even if another was canceled", () => {
    const result = checkReviewEligibility(
      customerInput({
        fulfillments: [
          { shipped_at: null, canceled_at: new Date("2026-11-03T00:00:00Z") },
          shippedFulfillment,
        ],
      })
    )
    expect(result.ok).toBe(true)
  })
})

describe("toEligibilityOrder", () => {
  it("maps a raw query result, dropping null rows and defaulting missing fields", () => {
    const mapped = toEligibilityOrder({
      id: "order_9",
      email: null,
      customer_id: undefined,
      status: "completed",
      items: [null, { product_id: "prod_a", variant_id: null }],
      fulfillments: [null, { shipped_at: new Date("2026-11-02T00:00:00Z") }],
    })
    expect(mapped).toEqual({
      id: "order_9",
      email: "",
      customer_id: null,
      status: "completed",
      canceled_at: null,
      items: [{ product_id: "prod_a", variant_id: null }],
      fulfillments: [{ shipped_at: new Date("2026-11-02T00:00:00Z"), canceled_at: null }],
    })
  })

  it("carries canceled_at and canceled fulfillments through", () => {
    const canceledAt = new Date("2026-11-04T00:00:00Z")
    const mapped = toEligibilityOrder({
      id: "order_9",
      canceled_at: canceledAt,
      fulfillments: [{ shipped_at: null, canceled_at: canceledAt }],
    })
    expect(mapped.canceled_at).toBe(canceledAt)
    expect(mapped.fulfillments).toEqual([{ shipped_at: null, canceled_at: canceledAt }])
    expect(mapped.items).toEqual([])
  })
})
