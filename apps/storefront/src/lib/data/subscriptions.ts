"use server"

import { sdk } from "@lib/config"
import { isStripeLike } from "@lib/constants"
import {
  parseMixedSubscribeResult,
  parseOrderList,
  parsePaymentMethodList,
  parseRenewalShippingQuote,
  parseSubscribeResult,
  parseSubscriptionDetail,
  parseSubscriptionList,
  parseSubscriptionOffer,
} from "@lib/util/subscription-parsers"
import type {
  SubscriptionActionState,
  SubscriptionCartResult,
  SubscriptionDetail,
  SubscriptionOffer,
  SubscriptionOrderLike,
  SubscriptionPaymentMethodList,
  SubscriptionRenewalShippingQuote,
  SubscriptionSummary,
} from "@lib/util/subscription-types"
import { parseCardSetupStart } from "@lib/util/subscription-card"
import { formatRenewalDate, getSubscriptionItems, isSubscriptionsEnabled, parsePaymentMethodUpdateSummary, paymentMethodUpdateMessage, referenceMatchesOrder, resolveSubscriptionLines } from "@lib/util/subscriptions"
import { isSubscriptionEnrollmentEnabled } from "./subscription-enrollment"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  advanceCartQueue,
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  setClaimableOrder,
} from "./cookies"

const OFFER_REVALIDATE_SECONDS = 300
const ID_PATTERN = /^[A-Za-z0-9_-]+$/

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

function isValidId(value: string): boolean {
  return ID_PATTERN.test(value)
}

async function revalidateCartTags(): Promise<void> {
  for (const tag of ["carts", "fulfillment"]) {
    revalidateTag(await getCacheTag(tag))
  }
}

// Offers ---------------------------------------------------------------------

function extractValidOffer(
  raw: unknown,
  productId: string,
  variantId: string
): SubscriptionOffer | null {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("subscription_offer" in raw) ||
    !raw.subscription_offer ||
    typeof raw.subscription_offer !== "object" ||
    !("source_scope" in raw.subscription_offer) ||
    raw.subscription_offer.source_scope !== "variant"
  ) {
    return null
  }
  const offer = parseSubscriptionOffer(raw)
  return offer?.product_id === productId && offer.variant_id === variantId
    ? offer
    : null
}

/**
 * The subscription offer for a product, or null when the feature is off, the
 * product has no plan, or the request fails for any reason. A missing offer
 * must never break a product page, so failures degrade to "no offer" on
 * purpose. Offers are scoped to the requested variant.
 */
export async function getSubscriptionOffer(
  productId: string,
  variantId: string,
  fresh = false,
  regionId?: string
): Promise<SubscriptionOffer | null> {
  if (
    !isSubscriptionsEnabled() ||
    !isValidId(productId) ||
    !isValidId(variantId)
  ) {
    return null
  }

  const headers = { ...(await getAuthHeaders()) }
  const cacheConfig = fresh || "authorization" in headers
    ? { cache: "no-store" as const }
    : {
        next: {
          ...(await getCacheOptions("products")),
          revalidate: OFFER_REVALIDATE_SECONDS,
        },
        cache: "force-cache" as const,
      }

  if (regionId && isValidId(regionId)) {
    try {
      const quotedRaw = await sdk.client.fetch<unknown>(
        `/store/retail-subscription-quote`,
        {
          method: "GET",
          headers,
          query: {
            product_id: productId,
            variant_id: variantId,
            region_id: regionId,
          },
          ...cacheConfig,
        }
      )
      const quoted = extractValidOffer(quotedRaw, productId, variantId)
      if (quoted) {
        return quoted
      }
    } catch {
      // Fall back to the plain offer endpoint.
    }
  }

  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/products/${productId}/subscription-offer`,
      {
        method: "GET",
        headers,
        query: { variant_id: variantId },
        ...cacheConfig,
      }
    )
    return extractValidOffer(raw, productId, variantId)
  } catch {
    return null
  }
}

export async function getRenewalShippingQuote(
  cartId: string
): Promise<SubscriptionRenewalShippingQuote | null> {
  if (!isValidId(cartId)) {
    return null
  }
  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/carts/${cartId}/retail-subscription-shipping-quote`,
      {
        method: "GET",
        headers: { ...(await getAuthHeaders()) },
        cache: "no-store",
      }
    )
    return parseRenewalShippingQuote(raw)
  } catch {
    return null
  }
}

// Cart and checkout ----------------------------------------------------------

/**
 * Applies or refreshes the "Subscription discount" on the cart. Safe to call
 * repeatedly. The backend repeats it inside the subscribe call, so a failure
 * here is reported but never fatal on its own.
 */
export async function syncSubscriptionPricing(
  cartId: string,
  options: { revalidate?: boolean } = {}
): Promise<SubscriptionCartResult> {
  if (!isValidId(cartId)) {
    return { ok: false, error: "Invalid cart." }
  }

  try {
    await sdk.client.fetch(`/store/carts/${cartId}/sync-subscription-pricing`, {
      method: "POST",
      headers: { ...(await getAuthHeaders()) },
      body: {},
    })
    if (options.revalidate !== false) {
      await revalidateCartTags()
    }
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Could not update the subscription price."),
    }
  }
}

/**
 * The offers behind every subscription line in the cart, in line order.
 * Missing or unavailable offers are dropped; the caller checks the count.
 */
export async function getCartSubscriptionOffers(
  cart: HttpTypes.StoreCart
): Promise<SubscriptionOffer[]> {
  const offers = await Promise.all(
    getSubscriptionItems(cart.items).map((item) =>
      item.product_id && item.variant_id
        ? getSubscriptionOffer(
            item.product_id,
            item.variant_id,
            true,
            cart.region_id ?? undefined
          )
        : Promise.resolve(null)
    )
  )
  return offers.filter((offer): offer is SubscriptionOffer => offer !== null)
}

async function validateEnrollmentPayment(cartId: string): Promise<SubscriptionCartResult> {
  const denied = { ok: false as const, error: "This subscription is unavailable. Remove it from your cart to continue." }
  if (!isValidId(cartId) || cartId !== await getCartId()) return denied
  try {
    const { cart } = await sdk.client.fetch<HttpTypes.StoreCartResponse>(`/store/carts/${cartId}`, {
      method: "GET",
      query: { fields: "id,region_id,*items,*items.metadata,*shipping_address" },
      headers: { ...(await getAuthHeaders()) },
      cache: "no-store",
    })
    if (!isSubscriptionEnrollmentEnabled(cart.shipping_address?.country_code)) return denied
    if (getSubscriptionItems(cart.items).length === 0) return denied
    const offers = await getCartSubscriptionOffers(cart)
    return resolveSubscriptionLines(cart, offers) ? { ok: true } : denied
  } catch {
    return denied
  }
}

/**
 * Starts a payment session for a subscription cart. The price is synced first,
 * and the session is created with setup_future_usage "off_session" and the
 * cart's customer, so the card is saved and renewals can be charged without
 * the customer present.
 */
export async function initiateSubscriptionPaymentSession(
  cart: HttpTypes.StoreCart,
  providerId: string
): Promise<SubscriptionCartResult> {
  const eligible = await validateEnrollmentPayment(cart.id)
  if (!eligible.ok) return eligible
  const synced = await syncSubscriptionPricing(cart.id)
  if (!synced.ok) {
    return synced
  }

  try {
    // Medusa's standard route only attaches a Stripe customer for signed-in
    // callers, so guests would not get their card saved. This route attaches
    // the cart's customer and sets setup_future_usage itself.
    await sdk.client.fetch(`/store/carts/${cart.id}/subscription-payment-session`, {
      method: "POST",
      headers: { ...(await getAuthHeaders()) },
      body: { provider_id: providerId },
    })
    revalidateTag(await getCacheTag("carts"))
    return { ok: true }
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "Could not start the payment."),
    }
  }
}

/**
 * Called when a subscription cart reaches the payment step. Syncs the price,
 * and recreates a Stripe session that was started before the cart became a
 * subscription (it would not save the card).
 */
export async function prepareSubscriptionPayment(
  cart: HttpTypes.StoreCart
): Promise<SubscriptionCartResult> {
  const eligible = await validateEnrollmentPayment(cart.id)
  if (!eligible.ok) return eligible
  const session = cart.payment_collection?.payment_sessions?.find(
    (candidate) => candidate.status === "pending"
  )
  // A session saves the card for renewals when it was created with
  // setup_future_usage and is attached to a customer. Non Stripe providers
  // (the manual test provider) have nothing to save.
  const savesCard =
    !isStripeLike(session?.provider_id) ||
    (session?.data?.setup_future_usage === "off_session" &&
      !!session.data.customer)

  if (session && !savesCard) {
    return initiateSubscriptionPaymentSession(cart, session.provider_id)
  }
  return syncSubscriptionPricing(cart.id)
}

async function resolveOrderCountry(
  cartId: string,
  headers: Record<string, string>
): Promise<string> {
  const fallback = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

  try {
    const { cart } = await sdk.client.fetch<HttpTypes.StoreCartResponse>(
      `/store/carts/${cartId}`,
      {
        method: "GET",
        query: { fields: "id,*shipping_address" },
        headers,
        cache: "no-store",
      }
    )
    return cart.shipping_address?.country_code?.toLowerCase() || fallback
  } catch {
    return fallback
  }
}

/**
 * Completes a subscription cart through POST /store/carts/:id/subscribe, which
 * replaces cart.complete: it places the order and creates the subscription.
 * Redirects to the order confirmation on success. Only returns on failure, so
 * the caller can show the message and the cart is kept for a retry.
 */
export async function placeSubscriptionOrder(
  cartId?: string
): Promise<Extract<SubscriptionCartResult, { ok: false }>> {
  const id = cartId || (await getCartId())

  if (!id || !isValidId(id)) {
    return { ok: false, error: "No cart found. Add the subscription again." }
  }

  const headers = { ...(await getAuthHeaders()) }
  const countryCode = await resolveOrderCountry(id, headers)

  let result: ReturnType<typeof parseSubscribeResult>

  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/carts/${id}/subscribe`,
      {
        method: "POST",
        headers,
        body: {},
      }
    )
    result = parseSubscribeResult(raw)
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(
        error,
        "We could not set up your subscription. You have not been charged twice; try again."
      ),
    }
  }

  if (!result) {
    return {
      ok: false,
      error:
        "We could not confirm your subscription. Check your orders before trying again.",
    }
  }

  revalidateTag(await getCacheTag("carts"))
  revalidateTag(await getCacheTag("orders"))

  // Guest orders (and the subscription they started) are claimed by the
  // account the shopper creates next; see claim-order.ts.
  if (!("authorization" in headers)) {
    try {
      await setClaimableOrder({ order_id: result.order_id, cart_id: id })
    } catch {
      // Only the account-linking convenience is lost; the order is placed.
    }
  }

  // A split checkout has more carts queued behind this one: the next
  // pending cart becomes active instead of clearing the cookie state.
  await advanceCartQueue(id)

  redirect(
    `/${countryCode}/order/${result.order_id}/confirmed?subscription=${result.subscription_id}`
  )
}

/**
 * Completes a mixed cart through POST /store/carts/:id/complete-with-subscriptions:
 * one order, one subscription per subscription line. Same cookie handling as
 * placeSubscriptionOrder, without a single subscription id in the redirect.
 */
export async function placeMixedSubscriptionOrder(
  cartId?: string
): Promise<Extract<SubscriptionCartResult, { ok: false }>> {
  const id = cartId || (await getCartId())

  if (!id || !isValidId(id)) {
    return { ok: false, error: "No cart found. Add the item again." }
  }

  const headers = { ...(await getAuthHeaders()) }
  const countryCode = await resolveOrderCountry(id, headers)

  let result: ReturnType<typeof parseMixedSubscribeResult>

  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/carts/${id}/complete-with-subscriptions`,
      {
        method: "POST",
        headers,
        body: {},
      }
    )
    result = parseMixedSubscribeResult(raw)
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(
        error,
        "We could not place your order. You have not been charged twice; try again."
      ),
    }
  }

  if (!result || result.subscription_ids.length === 0) {
    return {
      ok: false,
      error:
        "We could not confirm your order. Check your orders before trying again.",
    }
  }

  revalidateTag(await getCacheTag("carts"))
  revalidateTag(await getCacheTag("orders"))

  if (!("authorization" in headers)) {
    try {
      await setClaimableOrder({ order_id: result.order_id, cart_id: id })
    } catch {
      // Only the account-linking convenience is lost; the order is placed.
    }
  }

  await advanceCartQueue(id)

  redirect(`/${countryCode}/order/${result.order_id}/confirmed`)
}

// Customer reads (never cached) ----------------------------------------------

async function customerGet(
  path: string,
  query?: Record<string, string | number>
): Promise<unknown> {
  return sdk.client.fetch<unknown>(path, {
    method: "GET",
    query,
    headers: { ...(await getAuthHeaders()) },
    cache: "no-store",
  })
}

export async function listSubscriptions(): Promise<
  SubscriptionSummary[] | null
> {
  try {
    return parseSubscriptionList(
      await customerGet("/store/customers/me/subscriptions")
    )
  } catch {
    return null
  }
}

export async function retrieveSubscription(
  id: string
): Promise<SubscriptionDetail | null> {
  if (!isValidId(id)) {
    return null
  }
  try {
    return parseSubscriptionDetail(
      await customerGet(`/store/customers/me/subscriptions/${id}`)
    )
  } catch {
    return null
  }
}

/**
 * Subscriptions with their detail. The list endpoint carries no cadence, so
 * each row is completed with a detail request; a failed detail leaves the
 * summary alone.
 */
export async function listSubscriptionsWithDetail(): Promise<Array<{
  summary: SubscriptionSummary
  detail: SubscriptionDetail | null
}> | null> {
  const summaries = await listSubscriptions()
  if (!summaries) {
    return null
  }
  return Promise.all(
    summaries.map(async (summary) => ({
      summary,
      detail: await retrieveSubscription(summary.id),
    }))
  )
}

export async function listSubscriptionPaymentMethods(
  id: string
): Promise<SubscriptionPaymentMethodList | null> {
  if (!isValidId(id)) {
    return null
  }
  try {
    return parsePaymentMethodList(
      await customerGet(
        `/store/customers/me/subscriptions/${id}/payment-methods`
      )
    )
  } catch {
    return null
  }
}

/** The customer's recent orders, reduced to what the subscription pages need. */
export async function listSubscriptionOrders(): Promise<
  SubscriptionOrderLike[]
> {
  try {
    return parseOrderList(
      await customerGet("/store/orders", {
        limit: 100,
        order: "-created_at",
        fields:
          "id,display_id,order_code.code,created_at,total,currency_code,metadata",
      })
    )
  } catch {
    return []
  }
}

/**
 * Every subscription started by an order: SUB-<order code> and its -2, -3
 * siblings, or SUB-<display id> for subscriptions made before order codes.
 * The id from an old redirect is kept as a hint, but the reference match is
 * still listed so a mixed order shows all of them.
 */
export async function listOrderSubscriptions(input: {
  displayId: number | null
  orderCode?: string | null
  subscriptionId?: string | null
}): Promise<SubscriptionDetail[]> {
  const ids = new Set<string>()
  if (input.subscriptionId && isValidId(input.subscriptionId)) {
    ids.add(input.subscriptionId)
  }
  if (input.displayId !== null || input.orderCode) {
    const summaries = await listSubscriptions()
    for (const summary of summaries ?? []) {
      if (
        referenceMatchesOrder(summary.reference, {
          display_id: input.displayId,
          order_code: input.orderCode,
        })
      ) {
        ids.add(summary.id)
      }
    }
  }

  const details = await Promise.all(
    Array.from(ids).map((id) => retrieveSubscription(id))
  )
  return details.filter(
    (detail): detail is SubscriptionDetail => detail !== null
  )
}

/** The first subscription started by an order, for the sign-in destination. */
export async function retrieveOrderSubscription(input: {
  displayId: number | null
  orderCode?: string | null
  subscriptionId?: string | null
}): Promise<SubscriptionDetail | null> {
  const [subscription] = await listOrderSubscriptions(input)
  return subscription ?? null
}

// Customer actions (form actions for useActionState) -------------------------

const SUCCESS = (message: string): SubscriptionActionState => ({
  status: "success",
  message,
  error: null,
})

const FAILURE = (error: string): SubscriptionActionState => ({
  status: "error",
  message: null,
  error,
})

function readText(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === "string" ? value.trim() : ""
}

async function postSubscriptionAction(
  formData: FormData,
  path: string,
  body: Record<string, unknown>,
  successMessage: string
): Promise<SubscriptionActionState> {
  const id = readText(formData, "subscription_id")
  if (!isValidId(id)) {
    return FAILURE("Subscription not found.")
  }

  try {
    await sdk.client.fetch(`/store/customers/me/subscriptions/${id}/${path}`, {
      method: "POST",
      headers: { ...(await getAuthHeaders()) },
      body,
    })
    return SUCCESS(successMessage)
  } catch (error) {
    return FAILURE(errorMessage(error, "Something went wrong. Try again."))
  }
}

export async function skipNextDelivery(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  return postSubscriptionAction(
    formData,
    "skip-next-delivery",
    {},
    "Your next delivery is skipped."
  )
}

export async function pauseSubscription(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const reason = readText(formData, "reason")
  return postSubscriptionAction(
    formData,
    "pause",
    reason ? { reason: reason.slice(0, 500) } : {},
    "Your subscription is paused. You will not be charged until you resume."
  )
}

export async function resumeSubscription(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const id = readText(formData, "subscription_id")
  if (!isValidId(id)) {
    return FAILURE("Subscription not found.")
  }

  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/customers/me/subscriptions/${id}/resume`,
      {
        method: "POST",
        headers: { ...(await getAuthHeaders()) },
        body: {},
      }
    )
    // A resumed subscription may have moved its next renewal forward, so say when.
    const detail = parseSubscriptionDetail(raw)
    const next = detail?.effective_next_renewal_at ?? detail?.next_renewal_at
    const date = next && new Date(next).getTime() > Date.now() ? formatRenewalDate(next) : null
    return SUCCESS(
      date
        ? `Your subscription is active again. Your next renewal is ${date}.`
        : "Your subscription is active again."
    )
  } catch (error) {
    return FAILURE(errorMessage(error, "Something went wrong. Try again."))
  }
}

export async function cancelSubscription(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const id = readText(formData, "subscription_id")
  if (!isValidId(id)) return FAILURE("Subscription not found.")

  try {
    const raw = await sdk.client.fetch<unknown>(`/store/customers/me/subscriptions/${id}/cancel`, {
      method: "POST",
      headers: { ...(await getAuthHeaders()) },
    })
    if (!raw || typeof raw !== "object" || !("subscription" in raw) ||
      !raw.subscription || typeof raw.subscription !== "object" ||
      !("id" in raw.subscription) || raw.subscription.id !== id ||
      !("status" in raw.subscription) || raw.subscription.status !== "cancelled") {
      return FAILURE("We could not confirm cancellation. Please check your subscription and try again.")
    }
    const effective = "cancel_effective_at" in raw.subscription ? raw.subscription.cancel_effective_at : null
    const date = typeof effective === "string" ? formatRenewalDate(effective) : null
    return SUCCESS(date ? `Your subscription is cancelled effective ${date}.` : "Your subscription is cancelled.")
  } catch (error) {
    return FAILURE(errorMessage(error, "We could not cancel your subscription. Please try again."))
  }
}

export async function changeSubscriptionAddress(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const required = [
    "first_name",
    "last_name",
    "address_1",
    "city",
    "postal_code",
    "country_code",
  ]
  if (required.some((key) => !readText(formData, key))) {
    return FAILURE("Fill in your name, address, city, postal code and country.")
  }
  const country = readText(formData, "country_code").toLowerCase()
  if (country.length !== 2) {
    return FAILURE("Choose a country.")
  }

  const optional = (key: string): string | null =>
    readText(formData, key) || null

  return postSubscriptionAction(
    formData,
    "change-address",
    {
      first_name: readText(formData, "first_name"),
      last_name: readText(formData, "last_name"),
      company: optional("company"),
      address_1: readText(formData, "address_1"),
      address_2: optional("address_2"),
      city: readText(formData, "city"),
      postal_code: readText(formData, "postal_code"),
      province: optional("province"),
      country_code: country,
      phone: optional("phone"),
    },
    "Your delivery address is updated."
  )
}

export async function selectPaymentMethod(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const id = readText(formData, "subscription_id")
  const paymentMethodId = readText(formData, "payment_method_id")
  const providerId = readText(formData, "provider_id")
  if (!isValidId(id)) {
    return FAILURE("Subscription not found.")
  }
  if (!paymentMethodId) {
    return FAILURE("Choose a card.")
  }

  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/customers/me/subscriptions/${id}/payment-method-all`,
      {
        method: "POST",
        headers: { ...(await getAuthHeaders()) },
        body: {
          payment_method_id: paymentMethodId,
          ...(providerId ? { provider_id: providerId } : {}),
        },
      }
    )
    return SUCCESS(paymentMethodUpdateMessage(parsePaymentMethodUpdateSummary(raw)))
  } catch (error) {
    return FAILURE(errorMessage(error, "Something went wrong. Try again."))
  }
}

/** Starts saving a new card for this subscription: the client secret for the card form and the Stripe provider it saves to. */
export async function startSubscriptionCardSetup(
  id: string
): Promise<{ ok: true; clientSecret: string; providerId: string } | { ok: false; message: string }> {
  if (!isValidId(id)) {
    return { ok: false, message: "Subscription not found." }
  }
  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/customers/me/subscriptions/${id}/payment-method-setup`,
      { method: "POST", headers: { ...(await getAuthHeaders()) }, body: {} }
    )
    const start = parseCardSetupStart(raw)
    return start
      ? { ok: true, ...start }
      : { ok: false, message: "Stripe did not start the card form. Try again." }
  } catch (error) {
    return { ok: false, message: errorMessage(error, "Something went wrong. Try again.") }
  }
}

export async function retryPayment(
  _state: SubscriptionActionState,
  formData: FormData
): Promise<SubscriptionActionState> {
  const result = await postSubscriptionAction(
    formData,
    "retry-payment",
    {},
    "We are retrying your payment. Check back in a moment."
  )

  if (result.status === "success") {
    revalidateTag(await getCacheTag("orders"))
  }
  return result
}
