"use server"

import "server-only"

import {
  ATTRIBUTION_COOKIE,
  decodeAttribution,
  type LandingAttribution,
} from "@/lib/util/attribution"
import {
  WHOLESALE_CACHE_ID_COOKIE,
  WHOLESALE_CART_COOKIE,
  WHOLESALE_JWT_COOKIE,
} from "@/lib/util/cookie-names"
import { cookies as nextCookies } from "next/headers"

export const getAuthHeaders = async (): Promise<
  { authorization: string } | {}
> => {
  try {
    const cookies = await nextCookies()
    const token = cookies.get(WHOLESALE_JWT_COOKIE)?.value

    if (token) {
      return { authorization: `Bearer ${token}` }
    }

    return {}
  } catch (error) {
    return {}
  }
}

export const getCacheTag = async (tag: string): Promise<string> => {
  try {
    const cookies = await nextCookies()
    const cacheId = cookies.get(WHOLESALE_CACHE_ID_COOKIE)?.value

    if (!cacheId) {
      return ""
    }

    return `${tag}-${cacheId}`
  } catch (error) {
    return ""
  }
}

// Price data must never use getCacheOptions. Use pricedFetchOptions to scope prices to the current login.
export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | {}> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cacheTag = await getCacheTag(tag)

  if (!cacheTag) {
    return {}
  }

  return { tags: [`${cacheTag}`] }
}

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies()

  cookies.set(WHOLESALE_JWT_COOKIE, token, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    // Not strict: the catalog needs sign-in, and strict would sign a buyer out
    // of any product link opened from an email.
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()

  cookies.delete(WHOLESALE_JWT_COOKIE)
}

export const getCartId = async () => {
  const cookies = await nextCookies()

  return cookies.get(WHOLESALE_CART_COOKIE)?.value
}

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies()

  cookies.set(WHOLESALE_CART_COOKIE, cartId, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
}

export const removeCartId = async () => {
  const cookies = await nextCookies()

  cookies.set(WHOLESALE_CART_COOKIE, "", {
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
