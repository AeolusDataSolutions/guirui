import {
  StoreSubscriptionSignInRequest,
  StoreSubscriptionSignInVerify,
} from "../validators"

describe("subscription sign-in validators", () => {
  it("accepts a plain email and a six-digit numeric code", () => {
    expect(
      StoreSubscriptionSignInRequest.safeParse({ email: "buyer@example.com" })
        .success,
    ).toBe(true)
    expect(
      StoreSubscriptionSignInVerify.safeParse({
        email: "buyer@example.com",
        code: "012345",
      }).success,
    ).toBe(true)
  })

  it("rejects attacker-supplied identity fields", () => {
    expect(
      StoreSubscriptionSignInRequest.safeParse({
        email: "buyer@example.com",
        customer_id: "cus_123",
      }).success,
    ).toBe(false)
    expect(
      StoreSubscriptionSignInVerify.safeParse({
        email: "buyer@example.com",
        code: "123456",
        actor_id: "cus_123",
        token: "anything",
      }).success,
    ).toBe(false)
  })

  it("rejects non-six-digit codes", () => {
    for (const code of ["12345", "1234567", "12345a", " 123456", "123456 "]) {
      expect(
        StoreSubscriptionSignInVerify.safeParse({
          email: "buyer@example.com",
          code,
        }).success,
      ).toBe(false)
    }
  })

  it("rejects invalid and oversized email addresses", () => {
    expect(
      StoreSubscriptionSignInRequest.safeParse({ email: "not-an-email" })
        .success,
    ).toBe(false)
    expect(
      StoreSubscriptionSignInRequest.safeParse({
        email: `${"a".repeat(250)}@example.com`,
      }).success,
    ).toBe(false)
  })
})
