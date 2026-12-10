import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { ensureSubscriptionAccountHolder, planGuestCustomerAttach } from "../attach-guest-customer"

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

describe("ensureSubscriptionAccountHolder", () => {
  const customerRow = (accountHolders: unknown[] = []) => ({
    id: "cus_1",
    email: "buyer@example.com",
    first_name: "Aya",
    last_name: "Liang",
    company_name: null,
    phone: null,
    billing_address: { city: "Toronto", country_code: "ca" },
    account_holders: accountHolders,
  })

  const fakeContainer = (customer: unknown) => {
    const graph = jest.fn(async () => ({ data: customer ? [customer] : [] }))
    const createAccountHolder = jest.fn(async () => ({ id: "pahl_1", provider_id: "pp_stripe_stripe-ca", external_id: "cus_stripe_1" }))
    const linkCreate = jest.fn(async () => undefined)
    const container = {
      resolve: (key: string) => {
        if (key === ContainerRegistrationKeys.QUERY) return { graph }
        if (key === Modules.PAYMENT) return { createAccountHolder }
        if (key === ContainerRegistrationKeys.LINK) return { create: linkCreate }
        throw new Error(`unexpected resolve: ${key}`)
      },
    } as never
    return { container, graph, createAccountHolder, linkCreate }
  }

  it("reuses an existing holder for the provider without creating or linking", async () => {
    const { container, createAccountHolder, linkCreate } = fakeContainer(
      customerRow([{ id: "pahl_9", provider_id: "pp_stripe_stripe-ca", external_id: "cus_stripe_9" }])
    )
    await expect(
      ensureSubscriptionAccountHolder(container, { customerId: "cus_1", providerId: "pp_stripe_stripe-ca" })
    ).resolves.toEqual({ id: "pahl_9", created: false })
    expect(createAccountHolder).not.toHaveBeenCalled()
    expect(linkCreate).not.toHaveBeenCalled()
  })

  it("creates and links a holder when the customer has none for the provider", async () => {
    const { container, createAccountHolder, linkCreate } = fakeContainer(customerRow())
    await expect(
      ensureSubscriptionAccountHolder(container, { customerId: "cus_1", providerId: "pp_stripe_stripe-ca" })
    ).resolves.toEqual({ id: "pahl_1", created: true })
    expect(createAccountHolder).toHaveBeenCalledTimes(1)
    expect(createAccountHolder).toHaveBeenCalledWith({
      provider_id: "pp_stripe_stripe-ca",
      context: { customer: expect.objectContaining({ id: "cus_1", email: "buyer@example.com" }) },
    })
    expect(linkCreate).toHaveBeenCalledWith({
      [Modules.CUSTOMER]: { customer_id: "cus_1" },
      [Modules.PAYMENT]: { account_holder_id: "pahl_1" },
    })
  })

  it("creates a holder when an existing holder has no external id", async () => {
    const { container, createAccountHolder } = fakeContainer(
      customerRow([{ id: "pahl_9", provider_id: "pp_stripe_stripe-ca", external_id: null }])
    )
    await expect(
      ensureSubscriptionAccountHolder(container, { customerId: "cus_1", providerId: "pp_stripe_stripe-ca" })
    ).resolves.toEqual({ id: "pahl_1", created: true })
    expect(createAccountHolder).toHaveBeenCalledTimes(1)
  })

  it("creates a holder when existing holders are for another provider", async () => {
    const { container, createAccountHolder } = fakeContainer(
      customerRow([{ id: "pahl_9", provider_id: "pp_stripe_stripe", external_id: "cus_stripe_9" }])
    )
    await expect(
      ensureSubscriptionAccountHolder(container, { customerId: "cus_1", providerId: "pp_stripe_stripe-ca" })
    ).resolves.toEqual({ id: "pahl_1", created: true })
    expect(createAccountHolder).toHaveBeenCalledTimes(1)
  })

  it("throws not-found for an unknown customer without creating anything", async () => {
    const { container, createAccountHolder, linkCreate } = fakeContainer(undefined)
    await expect(
      ensureSubscriptionAccountHolder(container, { customerId: "cus_missing", providerId: "pp_stripe_stripe-ca" })
    ).rejects.toThrow("Cart not found")
    expect(createAccountHolder).not.toHaveBeenCalled()
    expect(linkCreate).not.toHaveBeenCalled()
  })
})
