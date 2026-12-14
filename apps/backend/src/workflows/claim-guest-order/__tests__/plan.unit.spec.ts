import {
  CLAIM_WINDOW_MS,
  planClaimGuestOrder,
  type ClaimGuestOrderFacts,
} from "../plan"

const now = new Date("2026-12-10T12:00:00.000Z")

const facts = (overrides: Partial<ClaimGuestOrderFacts> = {}): ClaimGuestOrderFacts => ({
  now,
  claimantId: "cus_new",
  claimantEmail: "Buyer@Example.com",
  claimedCartId: "cart_1",
  order: {
    id: "order_1",
    email: "buyer@example.com",
    customerId: "cus_guest",
    cartId: "cart_1",
    createdAt: new Date("2026-12-09T12:00:00.000Z"),
  },
  owner: { id: "cus_guest", hasAccount: false },
  ...overrides,
})

describe("planClaimGuestOrder", () => {
  it("claims a guest order when the cart id, email and age all check out", () => {
    expect(planClaimGuestOrder(facts())).toEqual({
      action: "claim",
      fromCustomerId: "cus_guest",
    })
  })

  it("claims an order that has no customer record", () => {
    expect(
      planClaimGuestOrder(
        facts({
          order: { ...facts().order!, customerId: null },
          owner: null,
        })
      )
    ).toEqual({ action: "claim", fromCustomerId: null })
  })

  it("hides the order when it does not exist", () => {
    expect(planClaimGuestOrder(facts({ order: null }))).toEqual({
      action: "reject",
      reason: "not-found",
    })
  })

  it("hides the order when the cart id does not match", () => {
    expect(planClaimGuestOrder(facts({ claimedCartId: "cart_other" }))).toEqual({
      action: "reject",
      reason: "not-found",
    })
  })

  it("hides an order that has no cart", () => {
    expect(
      planClaimGuestOrder(facts({ order: { ...facts().order!, cartId: null } }))
    ).toEqual({ action: "reject", reason: "not-found" })
  })

  it("is a no-op when the claimant already owns the order", () => {
    expect(
      planClaimGuestOrder(
        facts({
          order: { ...facts().order!, customerId: "cus_new" },
          owner: { id: "cus_new", hasAccount: true },
        })
      )
    ).toEqual({ action: "noop" })
  })

  it("rejects an email mismatch", () => {
    expect(planClaimGuestOrder(facts({ claimantEmail: "other@example.com" }))).toEqual({
      action: "reject",
      reason: "email-mismatch",
    })
  })

  it("rejects an order owned by another registered customer", () => {
    expect(
      planClaimGuestOrder(facts({ owner: { id: "cus_guest", hasAccount: true } }))
    ).toEqual({ action: "reject", reason: "registered-owner" })
  })

  it("rejects an order older than the claim window", () => {
    const createdAt = new Date(now.getTime() - CLAIM_WINDOW_MS - 1000)
    expect(
      planClaimGuestOrder(facts({ order: { ...facts().order!, createdAt } }))
    ).toEqual({ action: "reject", reason: "expired" })
  })
})
