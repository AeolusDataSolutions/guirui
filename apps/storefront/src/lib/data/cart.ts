"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { normalizeEmail } from "@lib/util/normalize-email"
import { reusableClientSecret } from "@lib/util/stripe-session"
import {
  AUTOMATIC_DISCOUNT_REPLACED_MESSAGE,
  CODE_NOT_APPLIED_MESSAGE,
  isMissingEmailError,
  pendingCodeMessage,
} from "@lib/util/referral"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  advanceCartQueue,
  clearPendingCartIds,
  getAuthHeaders,
  getCacheTag,
  getCartId,
  getLandingAttribution,
  removeCartId,
  setCartId,
  setClaimableOrder,
  setCountryChoice,
  setPendingCartIds,
  setReferralCode,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "./locale-actions"
import { applyReferralCode, clearReferralIfMatches } from "./referral"
import { syncSubscriptionPricing } from "./subscriptions"
import type {
  CartConflictReason,
  PurchaseMode,
  SubscriptionCadence,
} from "@lib/util/subscription-types"
import {
  checkAddToCart,
  isMixedSubscriptionCheckoutEnabled,
  isSubscriptionCart,
  isSubscriptionsEnabled,
  planSubscriptionSplit,
} from "@lib/util/subscriptions"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(
  cartId?: string,
  fields?: string,
  options?: { fresh?: boolean }
) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name"
  let requestedFields = fields.includes("sales_channel")
    ? fields
    : `${fields},+sales_channel.id,+sales_channel.metadata`
  // The completed-cart check below must see completed_at even when a caller
  // passes restricted fields (the API omits unrequested fields entirely).
  if (!requestedFields.includes("completed_at")) {
    requestedFields = `${requestedFields},+completed_at`
  }

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields: requestedFields,
      },
      headers,
      cache: "no-store",
      // After a pricing write, bypass request memoization as well.
      ...(options?.fresh ? { signal: new AbortController().signal } : {}),
    })
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      // A completed cart is no cart: completion paths that bypass the
      // browser submit would otherwise leave the cookie pointing at the
      // purchased items indefinitely.
      if (cart.completed_at) {
        await removeCartId().catch(() => undefined)
        return null
      }
      const handle = (
        cart as { sales_channel?: { metadata?: { handle?: string } | null } | null }
      ).sales_channel?.metadata?.handle
      return handle === "wholesale" ? null : cart
    })
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id,metadata")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const [locale, attribution] = await Promise.all([
      getLocale(),
      getLandingAttribution(),
    ])
    const cartResp = await sdk.store.cart.create(
      {
        region_id: region.id,
        locale: locale || undefined,
        ...(attribution ? { metadata: { attribution } } : {}),
      },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  } else if (!cart.metadata?.attribution) {
    const attribution = await getLandingAttribution()
    if (attribution) {
      await sdk.store.cart
        .update(
          cart.id,
          { metadata: { ...(cart.metadata ?? {}), attribution } },
          {},
          headers
        )
        .catch(() => null)
    }
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)

      return cart
    })
    .catch(medusaError)
}

export type AddToCartResult =
  | { status: "added"; cart: HttpTypes.StoreCart | null }
  | { status: "conflict"; adding: PurchaseMode; reason: CartConflictReason }

/**
 * Adds a variant to the cart. With `subscription` the line is a subscription:
 * its metadata carries the cadence, which the backend treats as the source of
 * truth. A subscription is only ever in a cart by itself, so when the cart
 * already holds something incompatible the call returns a conflict instead of
 * changing anything, unless `replaceCart` says to empty the cart first.
 */
export async function addToCart({
  variantId,
  quantity,
  countryCode,
  subscription,
  replaceCart = false,
}: {
  variantId: string
  quantity: number
  countryCode: string
  subscription?: SubscriptionCadence
  replaceCart?: boolean
}): Promise<AddToCartResult> {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  if (subscription && !isSubscriptionsEnabled()) {
    throw new Error("Subscriptions are not available")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const adding: PurchaseMode = subscription ? "subscription" : "one_time"

  // The mixing rules only matter once the feature is on; with it off the
  // flow below is the plain add-to-cart.
  if (isSubscriptionsEnabled()) {
    const current = await retrieveCart(cart.id, "*items,*items.metadata")
    const reason = checkAddToCart(current?.items, adding)

    if (reason && !replaceCart) {
      return { status: "conflict", adding, reason }
    }

    if (reason) {
      for (const item of current?.items ?? []) {
        await sdk.store.cart
          .deleteLineItem(cart.id, item.id, {}, headers)
          .catch(medusaError)
      }
    }
  }

  await sdk.store.cart
    .createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity: subscription ? 1 : quantity,
        ...(subscription
          ? {
              metadata: {
                is_subscription: true,
                frequency_interval: subscription.frequency_interval,
                frequency_value: subscription.frequency_value,
              },
            }
          : {}),
      },
      {},
      headers
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)

  if (subscription) {
    // purchase_mode is optional on the backend (the line item metadata is the
    // source of truth), and the pricing sync is repeated at payment and again
    // by the subscribe call, so neither step may fail the add.
    await sdk.store.cart
      .update(cart.id, { metadata: { purchase_mode: "subscription" } }, {}, headers)
      .catch(() => undefined)
    await syncSubscriptionPricing(cart.id)
  } else {
    // Never fails the add: a bad or unknown code is dropped inside.
    await applyReferralCode(cart.id)
  }

  // Hand the fresh cart back to the caller. revalidateTag() makes Next.js send
  // a refreshed layout (and so the header cart) with this action's response,
  // but on the product page the client router was observed to often not
  // commit that payload, leaving the header at "Cart (0)". The client
  // publishes this return value as well (see lib/cart-store), so the header
  // does not depend on the router applying the payload.
  return { status: "added", cart: await retrieveCart(cart.id) }
}

export async function updateLineItem({
  lineId,
  quantity,
  metadata,
}: {
  lineId: string
  quantity: number
  metadata?: Record<string, unknown>
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .updateLineItem(
      cartId,
      lineId,
      { quantity, ...(metadata ? { metadata } : {}) },
      {},
      headers
    )
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)

  // Hand the fresh cart back so the client can publish it to the header
  // (see lib/cart-store).
  return retrieveCart(cartId)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)

  return retrieveCart(cartId)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return resp
    })
    .catch(medusaError)
}

/**
 * The client secret of a pending payment session for `providerId` that is safe
 * to confirm now: read fresh from Medusa, its amount equal to the current cart
 * total. Null when there is none, so the caller starts a new session. Used at
 * Place Order, where the PaymentIntent is created late (deferred intent).
 */
export async function getPendingPaymentClientSecret(
  cartId: string,
  providerId: string,
  options: { requireSavedCard?: boolean } = {}
): Promise<string | null> {
  if (!/^cart_[A-Za-z0-9]+$/.test(cartId)) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cart = await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${cartId}`, {
      method: "GET",
      query: {
        fields: "id,+total,*payment_collection,*payment_collection.payment_sessions",
      },
      headers,
      cache: "no-store",
    })
    .then(({ cart }) => cart)
    .catch(medusaError)

  return reusableClientSecret(cart, providerId, options)
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)
    })
    .catch(medusaError)
}

/**
 * Applies a single coupon/promotion code to the active cart.
 * Normalizes input, filters out automatic promotions from manual promo_codes,
 * updates the cart, and re-syncs any active payment session with the new total.
 */
export async function applyPromoCode(
  code: string
): Promise<{
  success: boolean
  error?: string
  /** The code is saved and will be applied once the cart has an email. */
  pending?: boolean
  message?: string
}> {
  try {
    const cartId = await getCartId()
    if (!cartId) {
      return { success: false, error: "No active cart found" }
    }

    const trimmed = (code || "").trim().toUpperCase()
    if (!trimmed) {
      return { success: false, error: "Please enter a coupon code" }
    }

    const headers = { ...(await getAuthHeaders()) }
    const cart = await retrieveCart(
      cartId,
      "*promotions,*payment_collection,*payment_collection.payment_sessions"
    )
    const existingManualCodes = (cart?.promotions ?? [])
      .filter((p) => p.code && !p.is_automatic)
      .map((p) => p.code!)

    if (existingManualCodes.includes(trimmed)) {
      return { success: false, error: "Coupon code is already applied" }
    }

    const nextCodes = [...existingManualCodes, trimmed]
    const updated = await sdk.store.cart.update(
      cartId,
      { promo_codes: nextCodes },
      { fields: "*promotions" },
      headers
    )

    // Medusa answers 200 and drops a code that doesn't count for this cart,
    // for example an ambassador code the cart's email already used.
    if (
      Array.isArray(updated.cart?.promotions) &&
      !updated.cart.promotions.some((p) => p.code?.toUpperCase() === trimmed)
    ) {
      return { success: false, error: CODE_NOT_APPLIED_MESSAGE }
    }

    // If a payment session was already initialized (e.g. Stripe), re-initialize
    // it so the Stripe PaymentIntent amount reflects the newly discounted total.
    const previousSession =
      cart?.payment_collection?.payment_sessions?.find(
        (s) => s.status === "pending"
      )
    if (previousSession?.provider_id && updated.cart) {
      try {
        await sdk.store.payment.initiatePaymentSession(
          updated.cart,
          { provider_id: previousSession.provider_id },
          {},
          headers
        )
      } catch {
        // Ignored; payment step will initiate if not ready
      }
    }

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
    const fulfillmentCacheTag = await getCacheTag("fulfillment")
    revalidateTag(fulfillmentCacheTag)

    // An ambassador code takes the automatic bundle discount off the cart;
    // say so rather than let the discount vanish silently.
    const automaticBefore = (cart?.promotions ?? []).filter((p) => p.is_automatic)
    const remaining = new Set((updated.cart?.promotions ?? []).map((p) => p.id))
    if (automaticBefore.some((p) => !remaining.has(p.id))) {
      return { success: true, message: AUTOMATIC_DISCOUNT_REPLACED_MESSAGE }
    }

    return { success: true }
  } catch (error: any) {
    const errorData = error?.response?.data
    const message =
      typeof errorData === "object" && errorData !== null
        ? errorData.message || error.message
        : error?.message || "Invalid coupon code"

    // Ambassador codes need the cart's email. Keep the code and apply it at
    // checkout, the same way a `?ref=` link does.
    if (isMissingEmailError(message)) {
      const pendingCode = (code || "").trim().toUpperCase()
      try {
        await setReferralCode(pendingCode)
        revalidateTag(await getCacheTag("carts"))
        return {
          success: true,
          pending: true,
          message: pendingCodeMessage(pendingCode),
        }
      } catch {
        // Fall through to the plain error.
      }
    }
    return {
      success: false,
      error: message.charAt(0).toUpperCase() + message.slice(1),
    }
  }
}

/**
 * Removes a manual promotion code from the cart.
 */
export async function removePromoCode(
  code: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const cartId = await getCartId()
    if (!cartId) {
      return { success: false, error: "No active cart found" }
    }

    const headers = { ...(await getAuthHeaders()) }
    const cart = await retrieveCart(
      cartId,
      "*promotions,*payment_collection,*payment_collection.payment_sessions"
    )
    const existingManualCodes = (cart?.promotions ?? [])
      .filter((p) => p.code && !p.is_automatic && p.code !== code)
      .map((p) => p.code!)

    const updated = await sdk.store.cart.update(
      cartId,
      { promo_codes: existingManualCodes },
      {},
      headers
    )

    const previousSession =
      cart?.payment_collection?.payment_sessions?.find(
        (s) => s.status === "pending"
      )
    if (previousSession?.provider_id && updated.cart) {
      try {
        await sdk.store.payment.initiatePaymentSession(
          updated.cart,
          { provider_id: previousSession.provider_id },
          {},
          headers
        )
      } catch {
        // Ignored
      }
    }

    // Otherwise the next add-to-cart would put the code straight back.
    await clearReferralIfMatches(code)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
    const fulfillmentCacheTag = await getCacheTag("fulfillment")
    revalidateTag(fulfillmentCacheTag)

    return { success: true }
  } catch (error: any) {
    const errorData = error?.response?.data
    const message =
      typeof errorData === "object" && errorData !== null
        ? errorData.message || error.message
        : error?.message || "Failed to remove coupon code"
    return {
      success: false,
      error: message.charAt(0).toUpperCase() + message.slice(1),
    }
  }
}

export async function applyGiftCard(code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  codeToRemove: string,
  giftCards: any[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (e: any) {
    return e.message
  }
}

type SplitAddressSource = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

/**
 * Copies only the storefront address fields into a cart-create payload.
 * Persisted cart addresses carry entity fields (id, timestamps, cart_id)
 * that Medusa's strict cart-create validator rejects verbatim.
 */
function copySplitAddress(
  address: SplitAddressSource | null | undefined
): SplitAddressSource | undefined {
  if (!address) {
    return undefined
  }

  return {
    first_name: address.first_name,
    last_name: address.last_name,
    company: address.company,
    address_1: address.address_1,
    address_2: address.address_2,
    city: address.city,
    province: address.province,
    postal_code: address.postal_code,
    country_code: address.country_code,
    phone: address.phone,
  }
}

/**
 * Splits a mixed/multiple-subscription cart so each subscription line gets
 * its own single-item cart (the only shape the subscribe flow completes):
 * creates and attaches one cart per subscription line, copies the shipping
 * method, syncs pricing, only then deletes the subscription lines from the
 * original (which keeps the one-time items), switches the cart cookie to
 * the first subscription cart and queues the rest (subscription carts
 * first, the one-time original last). Any failure before the cookie switch
 * throws and leaves the original cart untouched; orphan carts created
 * along the way are harmless and invisible. Returns the first
 * subscription cart id, or null when no split is needed.
 */
export async function splitMixedSubscriptionCart(
  cart: HttpTypes.StoreCart
): Promise<string | null> {
  const plan = planSubscriptionSplit(cart.items)
  if (!plan.needsSplit) {
    return null
  }

  const headers = { ...(await getAuthHeaders()) }
  const shippingOptionId = cart.shipping_methods?.[0]?.shipping_option_id
  const subscriptionCartIds: string[] = []

  for (const item of plan.subscriptionItems) {
    const { cart: subscriptionCart } = await sdk.store.cart.create(
      {
        region_id: cart.region_id,
        email: cart.email ?? undefined,
        shipping_address: copySplitAddress(cart.shipping_address),
        billing_address: copySplitAddress(cart.billing_address),
      },
      {},
      headers
    )

    await sdk.store.cart.createLineItem(
      subscriptionCart.id,
      {
        variant_id: item.variant_id as string,
        quantity: 1,
        ...(item.metadata ? { metadata: item.metadata } : {}),
      },
      {},
      headers
    )

    if (shippingOptionId) {
      await sdk.store.cart.addShippingMethod(
        subscriptionCart.id,
        { option_id: shippingOptionId },
        {},
        headers
      )
    }

    // A failure here aborts the split before any cookie switch or deletion.
    await sdk.client.fetch(
      `/store/carts/${subscriptionCart.id}/attach-subscription-customer`,
      {
        method: "POST",
        headers,
        body: {},
      }
    )

    // Pricing sync failure is reported by the sync itself, never fatal.
    await syncSubscriptionPricing(subscriptionCart.id)

    subscriptionCartIds.push(subscriptionCart.id)
  }

  for (const item of plan.subscriptionItems) {
    await sdk.store.cart.deleteLineItem(cart.id, item.id, {}, headers)
  }

  const [firstSubscriptionCartId, ...restSubscriptionCartIds] =
    subscriptionCartIds
  await setCartId(firstSubscriptionCartId)
  const queue = [
    ...restSubscriptionCartIds,
    ...(plan.oneTimeItems.length > 0 ? [cart.id] : []),
  ]

  if (queue.length > 0) {
    await setPendingCartIds(queue)
  } else {
    await clearPendingCartIds()
  }

  return firstSubscriptionCartId
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const data = {
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: formData.get("shipping_address.address_2") || "",
        company: formData.get("shipping_address.company"),
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: formData.get("shipping_address.phone"),
      },
      email: normalizeEmail(formData.get("email")),
    } as any

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: formData.get("billing_address.address_2") || "",
        company: formData.get("billing_address.company"),
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: formData.get("billing_address.phone"),
      }
    await updateCart(data)
    // A subscription cart needs a linked customer before payment: guest
    // checkout binds the subscription to the customer record for the email
    // just saved, so attach (find or create) it now. A failure surfaces as
    // the form error rather than failing later at payment.
    const cart = await retrieveCart(cartId)
    if (cart && isSubscriptionCart(cart) && !cart.customer_id) {
      await sdk.client.fetch(
        `/store/carts/${cartId}/attach-subscription-customer`,
        {
          method: "POST",
          headers: { ...(await getAuthHeaders()) },
          body: {},
        }
      )
    }
    // A mixed/multiple-subscription cart splits into one subscription cart
    // per line at this point (subscriptions first, one-time cart last).
    // With the single-checkout flag on, the cart stays whole.
    // Failures throw into the catch below, before any cookie switch.
    if (
      cart &&
      planSubscriptionSplit(cart.items).needsSplit &&
      !isMixedSubscriptionCheckoutEnabled()
    ) {
      await splitMixedSubscriptionCart(cart)
    }
    // The cart has its email now, so an ambassador code held in the cookie can
    // go on. Never fails the step.
    await applyReferralCode(cartId)
  } catch (e: any) {
    return e.message
  }

  redirect(
    `/${formData.get("shipping_address.country_code")}/checkout?step=delivery`
  )
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
function usedCodeFromError(error: unknown): string | null {
  const data = (error as { response?: { data?: { message?: unknown } } })
    ?.response?.data
  const message = typeof data?.message === "string" ? data.message : ""
  return message.match(/^The code (\S+) has already been used with /)?.[1] ?? null
}

export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return cartRes
    })
    .catch(async (error) => {
      // The backend refuses a code its email already used. The shopper sees
      // the message as is; the cookie must not put the code back afterwards.
      const used = usedCodeFromError(error)
      if (used) {
        await clearReferralIfMatches(used)
      }
      return medusaError(error)
    })

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag)

    // A guest's order sits on a guest customer record. Remember it so an
    // account created next can claim it; signed-in orders are linked already.
    if (!("authorization" in headers)) {
      try {
        await setClaimableOrder({ order_id: cartRes.order.id, cart_id: id })
      } catch {
        // Only the account-linking convenience is lost; the order is placed.
      }
    }

    // Drops this cart from a split-checkout queue and moves on to the next.
    await advanceCartQueue(id)
    redirect(`/${countryCode}/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Moves the cart onto the region of the country the page's address names.
 * Used on storefront pages so a Canadian page never shows a US cart (or the
 * reverse). Does not revalidate caches: it runs during render, and the cart
 * fetch is uncached. Returns the currency the cart was in before the move
 * when it changed, so the page can say so.
 */
export async function alignCartToCountry(
  cart: HttpTypes.StoreCart,
  countryCode: string
): Promise<{ cart: HttpTypes.StoreCart; switchedFrom: string | null }> {
  const region = await getRegion(countryCode)

  if (!region || cart.region_id === region.id) {
    return { cart, switchedFrom: null }
  }

  const previousCurrency = cart.currency_code ?? null

  await sdk.store.cart.update(
    cart.id,
    { region_id: region.id },
    {},
    { ...(await getAuthHeaders()) }
  )

  if (isSubscriptionsEnabled() && isSubscriptionCart(cart)) {
    await syncSubscriptionPricing(cart.id, { revalidate: false })
  }

  const refreshed = await retrieveCart(cart.id, undefined, { fresh: true })
  const switchedFrom =
    previousCurrency && previousCurrency !== region.currency_code
      ? previousCurrency
      : null

  return { cart: refreshed ?? cart, switchedFrom }
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    const cart = await updateCart({ region_id: region.id })

    // Switching region reprices the variant in the new currency, but the
    // subscription discount is stored as an absolute line-item adjustment, so
    // Medusa keeps the old currency's dollar figure. Re-run the pricing sync
    // against the new gross instead of carrying the stale amount over.
    if (isSubscriptionsEnabled() && isSubscriptionCart(cart)) {
      await syncSubscriptionPricing(cartId)
    }

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag)

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag)

  await setCountryChoice(countryCode)

  redirect(`/${countryCode}${currentPath}`)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    headers,
    cache: "no-store",
  })
}
