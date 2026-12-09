import { isCartWriteAllowed } from "../cart-ownership-guard"

describe("isCartWriteAllowed", () => {
  it("allows writing a guest cart with no customer", () => {
    expect(isCartWriteAllowed({ cartCustomerId: null, actorId: null })).toBe(true)
    expect(isCartWriteAllowed({ cartCustomerId: undefined, actorId: "cus_any" })).toBe(true)
  })

  it("allows the owner to write their cart", () => {
    expect(isCartWriteAllowed({ cartCustomerId: "cus_owner", actorId: "cus_owner" })).toBe(true)
  })

  it("blocks another signed-in customer", () => {
    expect(isCartWriteAllowed({ cartCustomerId: "cus_owner", actorId: "cus_other" })).toBe(false)
  })

  it("blocks an anonymous caller once the cart belongs to a customer", () => {
    expect(isCartWriteAllowed({ cartCustomerId: "cus_owner", actorId: null })).toBe(false)
    expect(isCartWriteAllowed({ cartCustomerId: "cus_owner", actorId: undefined })).toBe(false)
  })
})
