import {
  decideFulfillment,
  decideWholesaleCartAccess,
  isPaymentCaptured,
} from "../wholesale-gate"

const wholesale = { metadata: { handle: "wholesale" } }
const retail = { metadata: { handle: "default" } }

const cartWith = (status: string | null | undefined) => ({
  sales_channel: wholesale,
  customer_id: "cus_1",
  customer: { employee: { company: { status } } },
})

describe("decideWholesaleCartAccess", () => {
  it("allows any retail or channel-less cart", () => {
    expect(decideWholesaleCartAccess({ sales_channel: retail })).toEqual({
      allowed: true,
    })
    expect(decideWholesaleCartAccess({})).toEqual({ allowed: true })
  })

  it("blocks a wholesale cart with no signed-in customer", () => {
    expect(decideWholesaleCartAccess({ sales_channel: wholesale })).toEqual({
      allowed: false,
      reason: "not_signed_in",
      message: "Sign in to order from the wholesale site.",
    })
  })

  it("blocks a signed-in customer with no company", () => {
    expect(
      decideWholesaleCartAccess({
        sales_channel: wholesale,
        customer_id: "cus_1",
        customer: { employee: null },
      }),
    ).toEqual({
      allowed: false,
      reason: "no_company",
      message:
        "Your account does not have a wholesale company yet. Apply for a wholesale account first.",
    })
    expect(
      decideWholesaleCartAccess({
        sales_channel: wholesale,
        customer_id: "cus_1",
        customer: null,
      }),
    ).toMatchObject({ allowed: false, reason: "no_company" })
  })

  it.each(["pending", "rejected", "suspended"])(
    "blocks a %s company",
    (status) => {
      expect(decideWholesaleCartAccess(cartWith(status))).toEqual({
        allowed: false,
        reason: "company_not_approved",
        message: "Your wholesale account is not approved.",
      })
    },
  )

  it("allows an approved company", () => {
    expect(decideWholesaleCartAccess(cartWith("approved"))).toEqual({
      allowed: true,
    })
  })

  it.each(["APPROVED", "weird", "", null, undefined])(
    "treats unknown status %p as not approved (fail closed)",
    (status) => {
      expect(decideWholesaleCartAccess(cartWith(status as any))).toMatchObject({
        allowed: false,
        reason: "company_not_approved",
      })
    },
  )
})

describe("isPaymentCaptured", () => {
  it("captured means every payment collection is completed", () => {
    expect(isPaymentCaptured({ payment_collections: [{ status: "completed" }] })).toBe(true)
    expect(
      isPaymentCaptured({
        payment_collections: [{ status: "completed" }, { status: "completed" }],
      }),
    ).toBe(true)
    expect(isPaymentCaptured({ payment_collections: [{ status: "authorized" }] })).toBe(false)
    expect(
      isPaymentCaptured({
        payment_collections: [{ status: "completed" }, { status: "authorized" }],
      }),
    ).toBe(false)
    expect(isPaymentCaptured({ payment_collections: [] })).toBe(false)
    expect(isPaymentCaptured({ payment_collections: null })).toBe(false)
    expect(isPaymentCaptured({})).toBe(false)
  })
})

describe("decideFulfillment", () => {
  it("refuses to fulfill an unpaid wholesale order but never touches retail orders", () => {
    const unpaid = [{ status: "authorized" }]
    expect(
      decideFulfillment({ sales_channel: wholesale, payment_collections: unpaid }),
    ).toEqual({
      allowed: false,
      message:
        "This wholesale order has not been paid yet, so it cannot be fulfilled.",
    })
    expect(
      decideFulfillment({ sales_channel: wholesale, payment_collections: [] }),
    ).toMatchObject({ allowed: false })
    expect(
      decideFulfillment({
        sales_channel: wholesale,
        payment_collections: [{ status: "completed" }],
      }),
    ).toEqual({ allowed: true })
    expect(
      decideFulfillment({ sales_channel: retail, payment_collections: unpaid }),
    ).toEqual({ allowed: true })
    expect(decideFulfillment({})).toEqual({ allowed: true })
  })
})
