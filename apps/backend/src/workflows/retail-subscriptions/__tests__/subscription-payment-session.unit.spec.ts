import { MedusaError } from "@medusajs/framework/utils"

const runSessions = jest.fn(async () => ({ result: {} }))
const runCollection = jest.fn(async () => ({ result: {} }))
jest.mock("@medusajs/medusa/core-flows", () => ({
  createPaymentSessionsWorkflow: () => ({ run: runSessions }),
  createPaymentCollectionForCartWorkflow: () => ({ run: runCollection }),
}))
const assertEnrollment = jest.fn(async () => undefined)
const assertCheckoutEnrollment = jest.fn(async () => undefined)
const enrollmentCart = jest.fn()
jest.mock("../enrollment", () => ({
  ...jest.requireActual("../enrollment"),
  assertEnrollment: (...args: unknown[]) => (assertEnrollment as (...a: unknown[]) => unknown)(...args),
  assertCheckoutEnrollment: (...args: unknown[]) => (assertCheckoutEnrollment as (...a: unknown[]) => unknown)(...args),
  enrollmentCart: (...args: unknown[]) => (enrollmentCart as (...a: unknown[]) => unknown)(...args),
}))

import { initiateSubscriptionPaymentSession } from "../subscription-payment-session"

const subItem = { quantity: 1, metadata: { is_subscription: true } }
const baseCart = { id: "cart_1", customer_id: "cus_guest", completed_at: undefined, shipping_address: { country_code: "us" }, items: [subItem] }

let cartRow: Record<string, unknown> | undefined
let customerRow: Record<string, unknown> | undefined
let collectionLinks: unknown[]
const graph = jest.fn(async ({ entity }: { entity: string }) => {
  if (entity === "cart") return { data: cartRow ? [cartRow] : [] }
  if (entity === "customer") return { data: customerRow ? [customerRow] : [] }
  if (entity === "cart_payment_collection") return { data: collectionLinks }
  if (entity === "payment_collection") return { data: [{ id: "paycol_1", payment_sessions: [] }] }
  return { data: [] }
})
const container = { resolve: () => ({ graph }) } as never

const run = (overrides: Partial<{ providerId: string; actorId: string }> = {}) =>
  initiateSubscriptionPaymentSession(container, { cartId: "cart_1", providerId: "pp_stripe_stripe", ...overrides })

const rejects = async (promise: Promise<unknown>, type: string, message?: RegExp) => {
  const error = await promise.then(() => null, (e) => e)
  expect(error).toBeInstanceOf(MedusaError)
  expect(error.type).toBe(type)
  if (message) expect(error.message).toMatch(message)
}

describe("initiateSubscriptionPaymentSession", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    enrollmentCart.mockResolvedValue(baseCart)
    cartRow = { id: "cart_1", customer_id: "cus_guest", email: "guest@example.com", completed_at: null }
    customerRow = { id: "cus_guest", has_account: false }
    collectionLinks = [{ payment_collection_id: "paycol_1" }]
  })

  it("creates the session for a guest customer record with off-session setup", async () => {
    const result = await run()
    expect(runSessions).toHaveBeenCalledWith({
      input: {
        payment_collection_id: "paycol_1",
        provider_id: "pp_stripe_stripe",
        customer_id: "cus_guest",
        data: { setup_future_usage: "off_session" },
        context: {},
      },
    })
    expect(runCollection).not.toHaveBeenCalled()
    expect(result).toMatchObject({ id: "paycol_1" })
  })

  it("creates the payment collection when the cart has none", async () => {
    collectionLinks = []
    graph.mockImplementationOnce(async () => ({ data: [cartRow] })).mockImplementationOnce(async () => ({ data: [customerRow] })).mockImplementationOnce(async () => ({ data: [] })).mockImplementationOnce(async () => ({ data: [{ payment_collection_id: "paycol_9" }] }))
    await run()
    expect(runCollection).toHaveBeenCalledWith({ input: { cart_id: "cart_1" } })
    expect(runSessions).toHaveBeenCalledWith({ input: expect.objectContaining({ payment_collection_id: "paycol_9" }) })
  })

  it("uses the signed-in owner", async () => {
    customerRow = { id: "cus_guest", has_account: true }
    await run({ actorId: "cus_guest" })
    expect(runSessions).toHaveBeenCalledWith({ input: expect.objectContaining({ customer_id: "cus_guest" }) })
  })

  it("refuses a registered customer's cart for an anonymous caller", async () => {
    customerRow = { id: "cus_guest", has_account: true }
    await rejects(run(), MedusaError.Types.NOT_ALLOWED, /Sign in to subscribe with this email/)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("refuses a signed-in caller who does not own the cart", async () => {
    await rejects(run({ actorId: "cus_other" }), MedusaError.Types.NOT_ALLOWED)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("refuses a signed-in caller on an unlinked cart", async () => {
    cartRow = { ...cartRow, customer_id: null }
    await rejects(run({ actorId: "cus_other" }), MedusaError.Types.NOT_ALLOWED)
  })

  it("requires an email and linked customer for an anonymous caller", async () => {
    cartRow = { ...cartRow, customer_id: null }
    await rejects(run(), MedusaError.Types.INVALID_DATA)
    cartRow = { id: "cart_1", customer_id: "cus_guest", email: null, completed_at: null }
    await rejects(run(), MedusaError.Types.INVALID_DATA)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("rejects a non-subscription cart", async () => {
    enrollmentCart.mockResolvedValue({ ...baseCart, items: [{ quantity: 1, metadata: {} }] })
    await rejects(run(), MedusaError.Types.INVALID_DATA, /subscription/i)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("rejects non-Stripe providers and the wrong Stripe account for the country", async () => {
    await rejects(run({ providerId: "pp_system_default" }), MedusaError.Types.INVALID_DATA)
    await rejects(run({ providerId: "pp_stripe_stripe-ca" }), MedusaError.Types.INVALID_DATA)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("answers 404 for a missing cart and rejects a completed one", async () => {
    enrollmentCart.mockResolvedValue(undefined)
    await rejects(run(), MedusaError.Types.NOT_FOUND)
    enrollmentCart.mockResolvedValue({ ...baseCart, completed_at: "2026-01-01" })
    await rejects(run(), MedusaError.Types.CONFLICT)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("stops when enrollment rules fail", async () => {
    assertCheckoutEnrollment.mockRejectedValueOnce(new MedusaError(MedusaError.Types.INVALID_DATA, "Subscription enrollment is unavailable"))
    await rejects(run(), MedusaError.Types.INVALID_DATA, /unavailable/)
    expect(runSessions).not.toHaveBeenCalled()
  })

  it("accepts a mixed cart through the checkout enrollment check when the flag is on", async () => {
    process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED = "true"
    enrollmentCart.mockResolvedValue({
      ...baseCart,
      items: [subItem, { ...subItem, metadata: { is_subscription: true, frequency_interval: "week", frequency_value: 4 } }, { quantity: 1, metadata: {} }],
    })
    await run()
    expect(assertCheckoutEnrollment).toHaveBeenCalledWith(container, expect.objectContaining({ id: "cart_1" }), undefined, true, { allowLinkedCustomer: true })
    expect(runSessions).toHaveBeenCalled()
    delete process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED
  })
})
