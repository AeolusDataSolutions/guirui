import { isOrderReadAllowed } from "../order-ownership-guard"

describe("isOrderReadAllowed", () => {
  it("allows reading an order with no customer", () => {
    expect(isOrderReadAllowed({ orderCustomerId: null, customerHasAccount: false, actorId: null })).toBe(true)
  })

  it("keeps the order id as the capability for anonymous checkout customers", () => {
    expect(
      isOrderReadAllowed({ orderCustomerId: "cus_guest", customerHasAccount: false, actorId: null }),
    ).toBe(true)
    expect(
      isOrderReadAllowed({ orderCustomerId: "cus_guest", customerHasAccount: false, actorId: "cus_other" }),
    ).toBe(true)
  })

  it("allows the registered owner to read their order", () => {
    expect(
      isOrderReadAllowed({ orderCustomerId: "cus_owner", customerHasAccount: true, actorId: "cus_owner" }),
    ).toBe(true)
  })

  it("blocks another signed-in customer from an account-backed order", () => {
    expect(
      isOrderReadAllowed({ orderCustomerId: "cus_owner", customerHasAccount: true, actorId: "cus_other" }),
    ).toBe(false)
  })

  it("blocks an anonymous caller from an account-backed order", () => {
    expect(isOrderReadAllowed({ orderCustomerId: "cus_owner", customerHasAccount: true, actorId: null })).toBe(
      false,
    )
  })
})
