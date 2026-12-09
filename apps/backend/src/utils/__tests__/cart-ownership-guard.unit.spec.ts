import { isCartWriteAllowed } from "../cart-ownership-guard"

describe("isCartWriteAllowed", () => {
  it("allows writing a cart with no customer at all", () => {
    expect(isCartWriteAllowed({ cartCustomerId: null, customerHasAccount: false, actorId: null })).toBe(true)
    expect(
      isCartWriteAllowed({ cartCustomerId: undefined, customerHasAccount: false, actorId: "cus_any" }),
    ).toBe(true)
  })

  it("keeps the cart id as the capability for anonymous checkout customers", () => {
    expect(
      isCartWriteAllowed({ cartCustomerId: "cus_guest", customerHasAccount: false, actorId: null }),
    ).toBe(true)
  })

  it("allows the registered owner to write their cart", () => {
    expect(
      isCartWriteAllowed({ cartCustomerId: "cus_owner", customerHasAccount: true, actorId: "cus_owner" }),
    ).toBe(true)
  })

  it("blocks another signed-in customer", () => {
    expect(
      isCartWriteAllowed({ cartCustomerId: "cus_owner", customerHasAccount: true, actorId: "cus_other" }),
    ).toBe(false)
  })

  it("blocks an anonymous caller once the cart belongs to an account", () => {
    expect(
      isCartWriteAllowed({ cartCustomerId: "cus_owner", customerHasAccount: true, actorId: null }),
    ).toBe(false)
    expect(
      isCartWriteAllowed({ cartCustomerId: "cus_owner", customerHasAccount: true, actorId: undefined }),
    ).toBe(false)
  })
})
