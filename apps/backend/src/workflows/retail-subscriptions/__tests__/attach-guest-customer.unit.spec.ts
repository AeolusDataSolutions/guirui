import { planGuestCustomerAttach } from "../attach-guest-customer"

describe("planGuestCustomerAttach", () => {
  it("is already-linked for an anonymous caller on a linked cart", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: "cus_1",
        callerCustomerId: undefined,
        email: "buyer@example.com",
        existingCustomerIds: ["cus_1"],
      })
    ).toEqual({ action: "already-linked", customerId: "cus_1" })
  })

  it("is already-linked for the matching signed-in caller", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: "cus_1",
        callerCustomerId: "cus_1",
        email: "buyer@example.com",
        existingCustomerIds: ["cus_1"],
      })
    ).toEqual({ action: "already-linked", customerId: "cus_1" })
  })

  it("rejects a mismatched signed-in caller on a linked cart", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: "cus_1",
        callerCustomerId: "cus_2",
        email: "buyer@example.com",
        existingCustomerIds: ["cus_1"],
      })
    ).toEqual({ action: "reject-mismatch" })
  })

  it("links the signed-in caller when the cart has no customer", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: undefined,
        callerCustomerId: "cus_1",
        email: "buyer@example.com",
        existingCustomerIds: [],
      })
    ).toEqual({ action: "link", customerId: "cus_1" })
  })

  it("rejects a signed-in caller when the cart email belongs to another customer", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: undefined,
        callerCustomerId: "cus_1",
        email: "buyer@example.com",
        existingCustomerIds: ["cus_2"],
      })
    ).toEqual({ action: "reject-mismatch" })
  })

  it("links the existing customer found by email for an anonymous caller", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: undefined,
        callerCustomerId: undefined,
        email: "buyer@example.com",
        existingCustomerIds: ["cus_1"],
      })
    ).toEqual({ action: "link", customerId: "cus_1" })
  })

  it("creates a customer when no caller or existing customer matches the email", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: undefined,
        callerCustomerId: undefined,
        email: "buyer@example.com",
        existingCustomerIds: [],
      })
    ).toEqual({ action: "create" })
  })

  it("rejects an anonymous attach without a checkout email", () => {
    expect(
      planGuestCustomerAttach({
        cartCustomerId: undefined,
        callerCustomerId: undefined,
        email: undefined,
        existingCustomerIds: [],
      })
    ).toEqual({ action: "reject-no-email" })
  })

  it("fails closed whenever more than one customer matches the email", () => {
    const duplicates = ["cus_1", "cus_2"]
    expect(
      planGuestCustomerAttach({
        cartCustomerId: undefined,
        callerCustomerId: undefined,
        email: "buyer@example.com",
        existingCustomerIds: duplicates,
      })
    ).toEqual({ action: "reject-mismatch" })
    expect(
      planGuestCustomerAttach({
        cartCustomerId: "cus_1",
        callerCustomerId: "cus_1",
        email: "buyer@example.com",
        existingCustomerIds: duplicates,
      })
    ).toEqual({ action: "reject-mismatch" })
  })
})
