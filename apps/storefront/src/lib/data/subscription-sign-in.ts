"use server"

import { readOrderCode } from "@lib/util/order-number"
import { sdk } from "@lib/config"
import { normalizeEmail } from "@lib/util/normalize-email"
import { safeLocalRedirectPath } from "@lib/util/safe-redirect"
import {
  CODE_REQUIRED_MESSAGE,
  EMAIL_REQUIRED_MESSAGE,
  REQUEST_ERROR_MESSAGE,
  SIGN_IN_DISABLED_MESSAGE,
  TRANSFER_FAILED_MESSAGE,
  VERIFY_ERROR_MESSAGE,
  normalizeSubscriptionSignInCode,
  type SubscriptionSignInState,
} from "@lib/util/subscription-sign-in"
import { isValidEmail } from "@modules/account/components/reset-password/validation"
import { revalidateTag } from "next/cache"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { isIP } from "node:net"
import { getCacheTag, setAuthToken } from "./cookies"
import { transferCart } from "./customer"
import { retrieveOrder } from "./orders"
import { fillPostPurchaseName } from "./profile-name"
import { isSubscriptionEmailSignInEnabled } from "./subscription-sign-in-flag"
import { retrieveOrderSubscription } from "./subscriptions"

function readText(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

function readCountryCode(formData: FormData): string {
  const country = readText(formData, "country_code").trim().toLowerCase()
  return /^[a-z]{2}$/.test(country) ? country : "us"
}

function readDestination(formData: FormData, fallback: string): string {
  return safeLocalRedirectPath(readText(formData, "destination"), fallback)
}

function readEmail(formData: FormData): string | null {
  const email = normalizeEmail(readText(formData, "email"))
  return email && isValidEmail(email) ? email : null
}

async function clientIpHeader() {
  const ip = (await headers()).get("cf-connecting-ip")
  return ip && isIP(ip) ? { headers: { "cf-connecting-ip": ip } } : {}
}

async function requestCode(email: string): Promise<boolean> {
  try {
    await sdk.client.fetch("/store/subscription-sign-in/request", {
      ...(await clientIpHeader()),
      method: "POST",
      body: { email },
    })
    return true
  } catch {
    return false
  }
}

/**
 * Verifies the code and returns the customer-bound token. Only a successful
 * response with a non-empty token is accepted; callers install the cookie.
 */
async function verifyCode(
  email: string,
  code: string
): Promise<{ token: string } | { error: string }> {
  try {
    const response = await sdk.client.fetch<{ token?: unknown }>(
      "/store/subscription-sign-in/verify",
      {
        ...(await clientIpHeader()),
        method: "POST",
        body: { email, code },
      }
    )
    const token =
      response && typeof response.token === "string" ? response.token.trim() : ""

    return token ? { token } : { error: VERIFY_ERROR_MESSAGE }
  } catch {
    return { error: VERIFY_ERROR_MESSAGE }
  }
}

/**
 * Requests a six-digit code. The response is deliberately the same whether or
 * not an account exists, and a backend failure is reported generically so it
 * cannot reveal that either.
 */
export async function requestSubscriptionSignInCode(
  _currentState: SubscriptionSignInState,
  formData: FormData
): Promise<SubscriptionSignInState> {
  if (!isSubscriptionEmailSignInEnabled()) {
    return { state: "error", error: SIGN_IN_DISABLED_MESSAGE }
  }

  const email = readEmail(formData)

  if (!email) {
    return { state: "error", error: EMAIL_REQUIRED_MESSAGE }
  }

  if (!(await requestCode(email))) {
    return { state: "error", error: REQUEST_ERROR_MESSAGE, email }
  }

  return { state: "code_sent", email }
}

function readCredentials(
  formData: FormData
): { email: string; code: string } | { state: "error"; error: string; email?: string } {
  const email = readEmail(formData)

  if (!email) {
    return { state: "error", error: EMAIL_REQUIRED_MESSAGE }
  }

  const code = normalizeSubscriptionSignInCode(readText(formData, "code"))

  if (!code) {
    return { state: "error", error: CODE_REQUIRED_MESSAGE, email }
  }

  return { email, code }
}

/**
 * Signs a customer in from a subscription management deep link. This path
 * never transfers a cart: management pages are not part of checkout.
 */
export async function verifySubscriptionSignInForAccount(
  _currentState: SubscriptionSignInState,
  formData: FormData
): Promise<SubscriptionSignInState> {
  if (!isSubscriptionEmailSignInEnabled()) {
    return { state: "error", error: SIGN_IN_DISABLED_MESSAGE }
  }

  const credentials = readCredentials(formData)

  if ("state" in credentials) {
    return credentials
  }

  const verified = await verifyCode(credentials.email, credentials.code)

  if ("error" in verified) {
    return { state: "error", error: verified.error, email: credentials.email }
  }

  await setAuthToken(verified.token)
  revalidateTag(await getCacheTag("customers"))

  const fallback = `/${readCountryCode(formData)}/account/subscriptions`
  redirect(readDestination(formData, fallback))
}

/**
 * Signs a customer in at subscription checkout, then attaches the unfinished
 * cart from this browser's cart cookie. If the transfer fails the customer is
 * signed in but the cart cookie is left untouched, so the page can offer a
 * retry instead of silently losing the cart.
 */
export async function verifySubscriptionSignInForCheckout(
  _currentState: SubscriptionSignInState,
  formData: FormData
): Promise<SubscriptionSignInState> {
  if (!isSubscriptionEmailSignInEnabled()) {
    return { state: "error", error: SIGN_IN_DISABLED_MESSAGE }
  }

  const credentials = readCredentials(formData)

  if ("state" in credentials) {
    return credentials
  }

  const verified = await verifyCode(credentials.email, credentials.code)

  if ("error" in verified) {
    return { state: "error", error: verified.error, email: credentials.email }
  }

  await setAuthToken(verified.token)

  const destination = readDestination(
    formData,
    `/${readCountryCode(formData)}/checkout`
  )

  try {
    await transferCart()
  } catch {
    // No cache revalidation here: the checkout page must keep rendering the
    // gate so the retry state stays visible. The cart cookie is untouched.
    return {
      state: "transfer_failed",
      error: TRANSFER_FAILED_MESSAGE,
      email: credentials.email,
      destination,
    }
  }

  revalidateTag(await getCacheTag("customers"))
  revalidateTag(await getCacheTag("carts"))
  redirect(destination)
}

type OrderBoundEmail = {
  order: Awaited<ReturnType<typeof retrieveOrder>>
  email: string
}

/**
 * Resolves the only email an order-bound verification may use: the address
 * persisted on the order named by `order_id`. Any email submitted by the
 * browser is ignored entirely, so a code can never be steered to another
 * inbox. Returns null for a missing, unreadable, or email-less order.
 */
async function readOrderEmail(
  formData: FormData
): Promise<OrderBoundEmail | null> {
  const orderId = readText(formData, "order_id").trim()
  if (!orderId) return null

  const order = await retrieveOrder(orderId).catch(() => null)
  const email = normalizeEmail(order?.email)

  return order && email && isValidEmail(email) ? { order, email } : null
}

/**
 * Requests a code for the order's own email (post-purchase verification).
 * Unknown orders get the same generic failure as a backend error, without
 * ever calling the challenge endpoint with a client-supplied address.
 */
export async function requestSubscriptionSignInCodeForOrder(
  _currentState: SubscriptionSignInState,
  formData: FormData
): Promise<SubscriptionSignInState> {
  if (!isSubscriptionEmailSignInEnabled()) {
    return { state: "error", error: SIGN_IN_DISABLED_MESSAGE }
  }

  const resolved = await readOrderEmail(formData)

  if (!resolved) {
    return { state: "error", error: REQUEST_ERROR_MESSAGE }
  }

  if (!(await requestCode(resolved.email))) {
    return { state: "error", error: REQUEST_ERROR_MESSAGE, email: resolved.email }
  }

  return { state: "code_sent", email: resolved.email }
}

/**
 * Verifies a code against the order's email, then derives the destination
 * server-side from the now-authenticated subscription lookup — never from
 * client-supplied form fields. Falls back to the localized subscriptions
 * list when no subscription can be resolved for the order.
 */
export async function verifySubscriptionSignInForOrder(
  _currentState: SubscriptionSignInState,
  formData: FormData
): Promise<SubscriptionSignInState> {
  if (!isSubscriptionEmailSignInEnabled()) {
    return { state: "error", error: SIGN_IN_DISABLED_MESSAGE }
  }

  const resolved = await readOrderEmail(formData)

  if (!resolved) {
    return { state: "error", error: VERIFY_ERROR_MESSAGE }
  }

  const code = normalizeSubscriptionSignInCode(readText(formData, "code"))

  if (!code) {
    return { state: "error", error: CODE_REQUIRED_MESSAGE, email: resolved.email }
  }

  const verified = await verifyCode(resolved.email, code)

  if ("error" in verified) {
    return { state: "error", error: verified.error, email: resolved.email }
  }

  await setAuthToken(verified.token)
  await fillPostPurchaseName(verified.token, resolved.order.id)

  const country =
    resolved.order.currency_code?.toLowerCase() === "cad" ? "ca" : "us"
  let destination = `/${country}/account/subscriptions`
  const subscription = await retrieveOrderSubscription({
    displayId:
      typeof resolved.order.display_id === "number"
        ? resolved.order.display_id
        : null,
    orderCode: readOrderCode(resolved.order),
    subscriptionId: readText(formData, "subscription_id").trim() || null,
  }).catch(() => null)

  if (subscription?.id) {
    destination = `/${country}/account/subscriptions/${subscription.id}`
  }

  revalidateTag(await getCacheTag("customers"))
  redirect(destination)
}

/**
 * Retries attaching the cart after a successful sign-in, without asking for
 * another code. The auth and cart cookies are already in place, and a repeated
 * failure returns the same distinct state so the cart stays saved.
 */
export async function retrySubscriptionCheckoutCartTransfer(
  _currentState: SubscriptionSignInState,
  formData: FormData
): Promise<SubscriptionSignInState> {
  const email = readEmail(formData) ?? ""
  const destination = readDestination(
    formData,
    `/${readCountryCode(formData)}/checkout`
  )

  try {
    await transferCart()
  } catch {
    return {
      state: "transfer_failed",
      error: TRANSFER_FAILED_MESSAGE,
      email,
      destination,
    }
  }

  revalidateTag(await getCacheTag("customers"))
  revalidateTag(await getCacheTag("carts"))
  redirect(destination)
}
