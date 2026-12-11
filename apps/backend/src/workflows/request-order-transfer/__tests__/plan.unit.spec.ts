import { planOrderTransfer, type TransferFacts } from "../plan"

const facts = (overrides: Partial<TransferFacts> = {}): TransferFacts => ({
  callerId: "cus_me",
  accountEmail: " Buyer@Example.com ",
  order: {
    email: "buyer@example.com",
    status: "pending",
    customerId: "cus_guest",
    isWholesale: false,
  },
  owner: { id: "cus_guest", hasAccount: false },
  ...overrides,
})

const notFound = { action: "reject", reason: "not-found" }

describe("planOrderTransfer", () => {
  it("requests a transfer for a guest order, ignoring email case and spaces", () => {
    expect(planOrderTransfer(facts())).toEqual({ action: "request" })
  })

  it("requests a transfer for an order without a customer", () => {
    expect(
      planOrderTransfer(
        facts({ order: { email: "buyer@example.com", customerId: null, isWholesale: false }, owner: null }),
      ),
    ).toEqual({ action: "request" })
  })

  it("answers not-found when there is no such order", () => {
    expect(planOrderTransfer(facts({ order: null, owner: null }))).toEqual(notFound)
  })

  it("answers not-found when the order email differs from the account email, exactly like a wrong number", () => {
    expect(planOrderTransfer(facts({ accountEmail: "other@example.com" }))).toEqual(notFound)
  })

  it("answers not-found when the account has no readable email", () => {
    expect(planOrderTransfer(facts({ accountEmail: null }))).toEqual(notFound)
  })

  it("answers not-found for wholesale and canceled orders", () => {
    const base = { email: "buyer@example.com", customerId: "cus_guest" }
    expect(planOrderTransfer(facts({ order: { ...base, isWholesale: true } }))).toEqual(notFound)
    expect(
      planOrderTransfer(facts({ order: { ...base, status: "canceled", isWholesale: false } })),
    ).toEqual(notFound)
  })

  it("answers not-found when another registered account owns the order", () => {
    expect(
      planOrderTransfer(
        facts({
          order: { email: "buyer@example.com", customerId: "cus_other", isWholesale: false },
          owner: { id: "cus_other", hasAccount: true },
        }),
      ),
    ).toEqual(notFound)
  })

  it("answers already-yours only when the email matches and the caller owns it", () => {
    const own = { email: "buyer@example.com", customerId: "cus_me", isWholesale: false }
    expect(planOrderTransfer(facts({ order: own, owner: { id: "cus_me", hasAccount: true } }))).toEqual({
      action: "reject",
      reason: "already-yours",
    })
    expect(
      planOrderTransfer(
        facts({ accountEmail: "x@example.com", order: own, owner: { id: "cus_me", hasAccount: true } }),
      ),
    ).toEqual(notFound)
  })
})
