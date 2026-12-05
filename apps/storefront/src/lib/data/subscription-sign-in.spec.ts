import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const {
  fetchMock,
  setAuthToken,
  getCacheTag,
  transferCart,
  requestHeaders,
  revalidateTag,
  redirect,
} = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  setAuthToken: vi.fn(),
  getCacheTag: vi.fn(),
  transferCart: vi.fn(),
  requestHeaders: vi.fn(),
  revalidateTag: vi.fn(),
  redirect: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("@lib/config", () => ({ sdk: { client: { fetch: fetchMock } } }))
vi.mock("./cookies", () => ({ getCacheTag, setAuthToken }))
vi.mock("./customer", () => ({ transferCart }))
vi.mock("next/cache", () => ({ revalidateTag }))
vi.mock("next/headers", () => ({ headers: requestHeaders }))
vi.mock("next/navigation", () => ({ redirect }))

import {
  requestSubscriptionSignInCode,
  retrySubscriptionCheckoutCartTransfer,
  verifySubscriptionSignInForAccount,
  verifySubscriptionSignInForCheckout,
} from "./subscription-sign-in"
import {
  EMAIL_REQUIRED_MESSAGE,
  REQUEST_ERROR_MESSAGE,
  SIGN_IN_DISABLED_MESSAGE,
  TRANSFER_FAILED_MESSAGE,
  VERIFY_ERROR_MESSAGE,
} from "@lib/util/subscription-sign-in"

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData()
  data.set("email", "Friend@Example.com ")
  data.set("code", "123456")
  data.set("country_code", "ca")
  data.set("destination", "/ca/account/subscriptions/sub_1?tab=orders#renewal")

  for (const [key, value] of Object.entries(overrides)) {
    data.set(key, value)
  }

  return data
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv("SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED", "true")
  requestHeaders.mockResolvedValue(new Headers())
  getCacheTag.mockImplementation(async (tag: string) => `${tag}-cache`)
  redirect.mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("requesting a six-digit subscription code", () => {
  it("passes the browser's Cloudflare IP through to the backend limiter", async () => {
    requestHeaders.mockResolvedValue(new Headers({ "cf-connecting-ip": "192.0.2.20" }))
    fetchMock.mockResolvedValue({ accepted: true })

    await requestSubscriptionSignInCode(null, form())

    expect(fetchMock).toHaveBeenCalledWith(
      "/store/subscription-sign-in/request",
      expect.objectContaining({ headers: { "cf-connecting-ip": "192.0.2.20" } })
    )
  })

  it("normalizes the email and always reports the generic code-sent state", async () => {
    fetchMock.mockResolvedValue({})

    const result = await requestSubscriptionSignInCode(null, form())

    expect(fetchMock).toHaveBeenCalledWith(
      "/store/subscription-sign-in/request",
      { method: "POST", body: { email: "friend@example.com" } }
    )
    expect(result).toEqual({ state: "code_sent", email: "friend@example.com" })
    expect(setAuthToken).not.toHaveBeenCalled()
  })

  it("does not reveal whether the account exists when the backend fails", async () => {
    fetchMock.mockRejectedValue(new Error("identity friend@example.com not found"))

    const result = await requestSubscriptionSignInCode(null, form())

    expect(result).toEqual({
      state: "error",
      error: REQUEST_ERROR_MESSAGE,
      email: "friend@example.com",
    })
    expect(JSON.stringify(result)).not.toContain("not found")
    expect(setAuthToken).not.toHaveBeenCalled()
  })

  it("rejects an invalid email before calling the API", async () => {
    const result = await requestSubscriptionSignInCode(
      null,
      form({ email: "not-an-email" })
    )

    expect(result).toEqual({ state: "error", error: EMAIL_REQUIRED_MESSAGE })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(setAuthToken).not.toHaveBeenCalled()
  })

  it("never installs a cookie from the request action", async () => {
    fetchMock.mockResolvedValue({ token: "should-not-be-used" })

    await requestSubscriptionSignInCode(null, form())

    expect(setAuthToken).not.toHaveBeenCalled()
  })
})

describe("verifying a code for subscription management", () => {
  it("installs the token only after verification and keeps the exact localized deep link", async () => {
    fetchMock.mockResolvedValue({ token: "customer_token" })

    await verifySubscriptionSignInForAccount(null, form())

    expect(fetchMock).toHaveBeenCalledWith(
      "/store/subscription-sign-in/verify",
      {
        method: "POST",
        body: { email: "friend@example.com", code: "123456" },
      }
    )
    expect(setAuthToken).toHaveBeenCalledWith("customer_token")
    expect(revalidateTag).toHaveBeenCalledWith("customers-cache")
    expect(transferCart).not.toHaveBeenCalled()
    expect(redirect).toHaveBeenCalledWith(
      "/ca/account/subscriptions/sub_1?tab=orders#renewal"
    )
  })

  it("does not install a cookie or redirect when the code is rejected", async () => {
    fetchMock.mockResolvedValue({})

    const result = await verifySubscriptionSignInForAccount(null, form())

    expect(result).toEqual({
      state: "error",
      error: VERIFY_ERROR_MESSAGE,
      email: "friend@example.com",
    })
    expect(setAuthToken).not.toHaveBeenCalled()
    expect(revalidateTag).not.toHaveBeenCalled()
    expect(transferCart).not.toHaveBeenCalled()
    expect(redirect).not.toHaveBeenCalled()
  })

  it("does not install a cookie when the verify response has no usable token", async () => {
    fetchMock.mockResolvedValue({ token: "   " })

    const result = await verifySubscriptionSignInForAccount(null, form())

    expect(result).toMatchObject({ state: "error", error: VERIFY_ERROR_MESSAGE })
    expect(setAuthToken).not.toHaveBeenCalled()
    expect(redirect).not.toHaveBeenCalled()
  })

  it("validates the six-digit code before calling the API", async () => {
    const result = await verifySubscriptionSignInForAccount(
      null,
      form({ code: "12345" })
    )

    expect(result).toMatchObject({ state: "error" })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(setAuthToken).not.toHaveBeenCalled()
  })

  it("rejects an external destination and falls back to the localized subscriptions page", async () => {
    fetchMock.mockResolvedValue({ token: "customer_token" })

    await verifySubscriptionSignInForAccount(
      null,
      form({ destination: "https://evil.example/account" })
    )

    expect(redirect).toHaveBeenCalledWith("/ca/account/subscriptions")
  })

  it("rejects a protocol-relative destination", async () => {
    fetchMock.mockResolvedValue({ token: "customer_token" })

    await verifySubscriptionSignInForAccount(
      null,
      form({ destination: "//evil.example/account" })
    )

    expect(redirect).toHaveBeenCalledWith("/ca/account/subscriptions")
  })
})

describe("verifying a code at subscription checkout", () => {
  it("installs the cookie first, transfers the cart from its cookie and returns to checkout", async () => {
    fetchMock.mockResolvedValue({ token: "customer_token" })

    await verifySubscriptionSignInForCheckout(
      null,
      form({ destination: "/ca/checkout?step=payment" })
    )

    expect(setAuthToken).toHaveBeenCalledWith("customer_token")
    expect(transferCart).toHaveBeenCalledTimes(1)
    expect(setAuthToken.mock.invocationCallOrder[0]).toBeLessThan(
      transferCart.mock.invocationCallOrder[0]
    )
    expect(revalidateTag).toHaveBeenCalledWith("customers-cache")
    expect(revalidateTag).toHaveBeenCalledWith("carts-cache")
    expect(redirect).toHaveBeenCalledWith("/ca/checkout?step=payment")
  })

  it("returns a distinct transfer failure and does not redirect or discard the cart", async () => {
    fetchMock.mockResolvedValue({ token: "customer_token" })
    transferCart.mockRejectedValue(new Error("cart service unavailable"))

    const result = await verifySubscriptionSignInForCheckout(null, form())

    expect(result).toMatchObject({
      state: "transfer_failed",
      error: TRANSFER_FAILED_MESSAGE,
      email: "friend@example.com",
      destination: "/ca/account/subscriptions/sub_1?tab=orders#renewal",
    })
    expect(TRANSFER_FAILED_MESSAGE).toContain(
      "You're signed in, but we couldn't attach your cart"
    )
    expect(setAuthToken).toHaveBeenCalledWith("customer_token")
    expect(redirect).not.toHaveBeenCalled()
    expect(revalidateTag).not.toHaveBeenCalledWith("customers-cache")
    expect(revalidateTag).not.toHaveBeenCalledWith("carts-cache")
  })

  it("falls back to the localized checkout page for an external destination", async () => {
    fetchMock.mockResolvedValue({ token: "customer_token" })

    await verifySubscriptionSignInForCheckout(
      null,
      form({ destination: "https://evil.example/checkout" })
    )

    expect(redirect).toHaveBeenCalledWith("/ca/checkout")
  })
})

describe("retrying the cart transfer", () => {
  it("transfers without another code and redirects back to checkout", async () => {
    const retryData = form({ destination: "/us/checkout" })
    retryData.delete("code")

    await retrySubscriptionCheckoutCartTransfer(null, retryData)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(transferCart).toHaveBeenCalledTimes(1)
    expect(revalidateTag).toHaveBeenCalledWith("customers-cache")
    expect(revalidateTag).toHaveBeenCalledWith("carts-cache")
    expect(redirect).toHaveBeenCalledWith("/us/checkout")
  })

  it("returns the distinct failure again when the retry cannot transfer", async () => {
    const retryData = form({ destination: "/us/checkout" })
    retryData.delete("code")
    transferCart.mockRejectedValue(new Error("cart service unavailable"))

    const result = await retrySubscriptionCheckoutCartTransfer(null, retryData)

    expect(result).toMatchObject({
      state: "transfer_failed",
      error: TRANSFER_FAILED_MESSAGE,
      destination: "/us/checkout",
    })
    expect(redirect).not.toHaveBeenCalled()
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it("rejects an external retry destination and falls back to the localized checkout page", async () => {
    const retryData = form({ destination: "https://evil.example/checkout" })
    retryData.delete("code")

    await retrySubscriptionCheckoutCartTransfer(null, retryData)

    expect(redirect).toHaveBeenCalledWith("/ca/checkout")
  })
})

describe("the runtime flag", () => {
  it("disables email-code actions while retaining signed-in cart transfer", async () => {
    vi.stubEnv("SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED", "false")

    expect(await requestSubscriptionSignInCode(null, form())).toEqual({
      state: "error",
      error: SIGN_IN_DISABLED_MESSAGE,
    })
    expect(await verifySubscriptionSignInForAccount(null, form())).toEqual({
      state: "error",
      error: SIGN_IN_DISABLED_MESSAGE,
    })
    expect(await verifySubscriptionSignInForCheckout(null, form())).toEqual({
      state: "error",
      error: SIGN_IN_DISABLED_MESSAGE,
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(setAuthToken).not.toHaveBeenCalled()
    expect(transferCart).not.toHaveBeenCalled()
    expect(redirect).not.toHaveBeenCalled()

    await retrySubscriptionCheckoutCartTransfer(null, form({ destination: "/ca/checkout" }))
    expect(transferCart).toHaveBeenCalledTimes(1)
    expect(redirect).toHaveBeenCalledWith("/ca/checkout")
  })
})
