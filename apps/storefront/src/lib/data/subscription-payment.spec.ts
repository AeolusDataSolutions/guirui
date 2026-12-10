import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetch, initiate } = vi.hoisted(() => ({ fetch: vi.fn(), initiate: vi.fn() }))
vi.mock("server-only", () => ({}))
vi.mock("@lib/config", () => ({ sdk: { client: { fetch }, store: { payment: { initiatePaymentSession: initiate } } } }))
vi.mock("./cookies", () => ({ getAuthHeaders: async () => ({}), getCartId: async () => "cart_1", getCacheOptions: async () => ({}), getCacheTag: async () => "tag", removeCartId: vi.fn() }))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
import { getSubscriptionOffer, initiateSubscriptionPaymentSession, prepareSubscriptionPayment } from "./subscriptions"
import type { HttpTypes } from "@medusajs/types"

const cart = { id: "cart_1", shipping_address: { country_code: "us" }, items: [{ product_id: "prod_1", variant_id: "variant_1", quantity: 1, metadata: { is_subscription: true, frequency_interval: "month", frequency_value: 1 } }] } as unknown as HttpTypes.StoreCart
const offer = { subscription_offer: { is_subscription_available: true, source_scope: "variant", product_id: "prod_1", variant_id: "variant_1", allowed_frequencies: [{ frequency_interval: "month", frequency_value: 1, label: "Monthly" }] } }

describe("subscription payment validation", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "true")
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED", "true")
    vi.stubEnv("SUBSCRIPTION_ENROLLMENT_COUNTRIES", "us")
    fetch.mockImplementation(async (path: string) => path.includes("subscription-offer") ? offer : { cart })
  })

  it("requests the selected variant and a fresh offer", async () => {
    await getSubscriptionOffer("prod_1", "variant_1", true)
    expect(fetch).toHaveBeenCalledWith("/store/products/prod_1/subscription-offer", expect.objectContaining({ query: { variant_id: "variant_1" }, cache: "no-store" }))
  })

  it("rejects inherited product-wide offers for PDP, checkout and payment", async () => {
    fetch.mockImplementation(async (path: string) => path.includes("subscription-offer")
      ? { subscription_offer: { ...offer.subscription_offer, source_scope: "product" } }
      : { cart })
    expect(await getSubscriptionOffer("prod_1", "variant_1")).toBeNull()
    expect(await getSubscriptionOffer("prod_1", "variant_1", true)).toBeNull()
    expect((await prepareSubscriptionPayment(cart)).ok).toBe(false)
    expect((await initiateSubscriptionPaymentSession(cart, "pp_stripe_stripe")).ok).toBe(false)
    expect(initiate).not.toHaveBeenCalled()
  })

  it("blocks direct payment actions when enrollment is paused", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED", "false")
    expect((await prepareSubscriptionPayment(cart)).ok).toBe(false)
    expect((await initiateSubscriptionPaymentSession(cart, "pp_stripe_stripe")).ok).toBe(false)
    expect(initiate).not.toHaveBeenCalled()
  })

  it("blocks payment when the fresh offer is for another variant", async () => {
    fetch.mockImplementation(async (path: string) => path.includes("subscription-offer") ? { subscription_offer: { ...offer.subscription_offer, variant_id: "variant_other" } } : { cart })
    expect((await prepareSubscriptionPayment(cart)).ok).toBe(false)
    expect(initiate).not.toHaveBeenCalled()
  })
  describe("initiateSubscriptionPaymentSession", () => {
    const postedTo = () => fetch.mock.calls.filter((call: unknown[]) => String(call[0]).includes("subscription-payment-session"))

    it("posts the provider to the subscription payment session route", async () => {
      const result = await initiateSubscriptionPaymentSession(cart, "pp_stripe_stripe")
      expect(result).toEqual({ ok: true })
      expect(postedTo()).toHaveLength(1)
      expect(postedTo()[0][0]).toBe("/store/carts/cart_1/subscription-payment-session")
      expect(postedTo()[0][1]).toMatchObject({ method: "POST", body: { provider_id: "pp_stripe_stripe" } })
      expect(initiate).not.toHaveBeenCalled()
    })

    it("surfaces the backend refusal message to the shopper", async () => {
      fetch.mockImplementation(async (path: string) => {
        if (path.includes("subscription-payment-session")) throw new Error("Sign in to subscribe with this email")
        return path.includes("subscription-offer") ? offer : { cart }
      })
      const result = await initiateSubscriptionPaymentSession(cart, "pp_stripe_stripe")
      expect(result).toEqual({ ok: false, error: "Sign in to subscribe with this email" })
    })
  })
})
