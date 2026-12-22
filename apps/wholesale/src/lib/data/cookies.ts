"use server"

import "server-only"
import { serverCookieOptions } from "@/lib/util/cookie-policy"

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

  cookies.set(WHOLESALE_JWT_COOKIE, token, serverCookieOptions("account"))
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()

  cookies.set(WHOLESALE_JWT_COOKIE, "", serverCookieOptions("clear"))
}

export const getCartId = async () => {
  const cookies = await nextCookies()

  return cookies.get(WHOLESALE_CART_COOKIE)?.value
}

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies()

  cookies.set(WHOLESALE_CART_COOKIE, cartId, serverCookieOptions("account"))
}

export const removeCartId = async () => {
  const cookies = await nextCookies()

  cookies.set(WHOLESALE_CART_COOKIE, "", serverCookieOptions("clear"))
}

export const getLandingAttribution = async (): Promise<LandingAttribution | null> => {
  try {
    const cookies = await nextCookies()
    return decodeAttribution(cookies.get(ATTRIBUTION_COOKIE)?.value)
  } catch {
    return null
  }
}
