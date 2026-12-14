import "server-only"
import { cookies as nextCookies } from "next/headers"

import {
  ATTRIBUTION_COOKIE,
  decodeAttribution,
  type LandingAttribution,
} from "@lib/util/attribution"
import { advancePendingQueue } from "@lib/util/pending-carts"
import { REF_COOKIE, REF_MAX_AGE_SECONDS } from "@lib/util/referral"
import { COUNTRY_COOKIE } from "@lib/util/visitor-country"

export const getAuthHeaders = async (): Promise<
  { authorization: string } | Record<string, never>
> => {
  try {
    const cookies = await nextCookies()
    const token = cookies.get("_medusa_jwt")?.value

    if (!token) {
      return {}
    }

    return { authorization: `Bearer ${token}` }
  } catch {
    return {}
  }
}

export const getCacheTag = async (tag: string): Promise<string> => {
  try {
    const cookies = await nextCookies()
    const cacheId = cookies.get("_medusa_cache_id")?.value

    if (!cacheId) {
      return ""
    }

    return `${tag}-${cacheId}`
  } catch {
    return ""
  }
}

export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | Record<string, never>> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cacheTag = await getCacheTag(tag)

  if (!cacheTag) {
    return {}
  }

  return { tags: [`${cacheTag}`] }
}

// `sameSite: "lax"` rather than `"strict"`: the customer returns from a
// redirect-based payment method (iDEAL, Bancontact, ...) via a cross-site
// top-level navigation. A "strict" cookie is withheld on that navigation, so
// the storefront would see a logged-out, cartless visitor and render a 404 for
// the checkout page instead of resuming the order. "lax" is sent on top-level
// GET navigations while still blocking cross-site subrequests.
export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", token, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", "", {
    maxAge: -1,
  })
}

export type PendingCustomerAddress = {
  first_name?: string
  last_name?: string
  company?: string
  address_1: string
  address_2?: string
  city: string
  postal_code?: string
  province?: string
  country_code: string
  phone?: string
}

export type PendingCustomer = {
  email: string
  first_name?: string
  last_name?: string
  phone?: string
  address?: PendingCustomerAddress
}

// During the email verification flow the customer record isn't created until
// the customer verifies their email and logs in. We temporarily persist the
// extra signup fields in a cookie so they survive the customer leaving to open
// their inbox, and read them back when creating the customer at login.
export const setPendingCustomer = async (customer: PendingCustomer) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_pending_customer", JSON.stringify(customer), {
    maxAge: 60 * 60 * 24,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  })
}

export const getPendingCustomer = async (): Promise<PendingCustomer | null> => {
  const cookies = await nextCookies()
  const value = cookies.get("_medusa_pending_customer")?.value

  if (!value) {
    return null
  }

  try {
    return JSON.parse(value) as PendingCustomer
  } catch {
    return null
  }
}

export const removePendingCustomer = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_pending_customer", "", {
    maxAge: -1,
  })
}

export const CLAIMABLE_ORDER_COOKIE = "_guirui_claimable_order"

export type ClaimableOrder = { order_id: string; cart_id: string }

// A guest's order lives on a guest customer record, so an account they create
// right after checkout would never see it. The completed cart's id is a secret
// only this browser has, so the pair is kept here for a day and handed to the
// backend by the next sign-in or sign-up (see claim-order.ts).
export const setClaimableOrder = async (order: ClaimableOrder) => {
  const cookies = await nextCookies()
  cookies.set(
    CLAIMABLE_ORDER_COOKIE,
    JSON.stringify({ order_id: order.order_id, cart_id: order.cart_id }),
    {
      maxAge: 60 * 60 * 24,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    }
  )
}

export const getClaimableOrder = async (): Promise<ClaimableOrder | null> => {
  const cookies = await nextCookies()
  const value = cookies.get(CLAIMABLE_ORDER_COOKIE)?.value

  if (!value) {
    return null
  }

  try {
    const parsed = JSON.parse(value) as Partial<ClaimableOrder>
    return typeof parsed.order_id === "string" &&
      parsed.order_id &&
      typeof parsed.cart_id === "string" &&
      parsed.cart_id
      ? { order_id: parsed.order_id, cart_id: parsed.cart_id }
      : null
  } catch {
    return null
  }
}

export const clearClaimableOrder = async () => {
  const cookies = await nextCookies()
  cookies.set(CLAIMABLE_ORDER_COOKIE, "", {
    maxAge: -1,
  })
}

export const getCartId = async () => {
  const cookies = await nextCookies()
  return cookies.get("_medusa_cart_id")?.value
}

// See the note on `setAuthToken`: `sameSite: "lax"` so the cart cookie survives
// the cross-site return navigation from a redirect-based payment method.
export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", cartId, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

export const removeCartId = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", "", {
    maxAge: -1,
  })
}

/**
 * Carts created by the checkout split (see splitMixedSubscriptionCart),
 * queued behind the active cart. Stored as a JSON array of cart ids;
 * anything malformed reads as no queue rather than failing the page.
 */
export const getPendingCartIds = async (): Promise<string[]> => {
  const cookies = await nextCookies()
  const value = cookies.get("split_cart_ids")?.value

  if (!value) {
    return []
  }

  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed)
      ? parsed.filter(
          (id): id is string => typeof id === "string" && id.length > 0
        )
      : []
  } catch {
    return []
  }
}

export const setPendingCartIds = async (cartIds: string[]) => {
  const cookies = await nextCookies()
  cookies.set("split_cart_ids", JSON.stringify(cartIds), {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

export const clearPendingCartIds = async () => {
  const cookies = await nextCookies()
  cookies.set("split_cart_ids", "", {
    maxAge: -1,
  })
}

/**
 * Advances the split-checkout queue after `completedCartId` was checked out:
 * the next queued cart becomes the active cart and the rest stay queued;
 * with none left the queue and the cart cookie are cleared.
 */
export const advanceCartQueue = async (completedCartId: string) => {
  const { nextCartId, rest } = advancePendingQueue(
    await getPendingCartIds(),
    completedCartId
  )

  if (nextCartId) {
    await setCartId(nextCartId)
    if (rest.length > 0) {
      await setPendingCartIds(rest)
    } else {
      await clearPendingCartIds()
    }
  } else {
    await clearPendingCartIds()
    await removeCartId()
  }
}

/** Keeps the shopper's chosen country for visits that start without one in the address. */
export const setCountryChoice = async (countryCode: string) => {
  const cookies = await nextCookies()
  cookies.set(COUNTRY_COOKIE, countryCode, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

/** The ambassador code the middleware stored from a `?ref=` link, if any. */
export const getReferralCode = async (): Promise<string | undefined> => {
  const cookies = await nextCookies()
  return cookies.get(REF_COOKIE)?.value || undefined
}

/** Same options as the middleware, so a typed code behaves like a `?ref=` link. */
export const setReferralCode = async (code: string) => {
  const cookies = await nextCookies()
  cookies.set(REF_COOKIE, code, {
    path: "/",
    maxAge: REF_MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

export const clearReferralCode = async () => {
  const cookies = await nextCookies()
  cookies.set(REF_COOKIE, "", {
    path: "/",
    maxAge: -1,
  })
}

export const getLandingAttribution = async (): Promise<LandingAttribution | null> => {
  try {
    const cookies = await nextCookies()
    return decodeAttribution(cookies.get(ATTRIBUTION_COOKIE)?.value)
  } catch {
    return null
  }
}
