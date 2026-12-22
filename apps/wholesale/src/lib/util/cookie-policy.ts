import type { NextResponse } from "next/server"
import { WHOLESALE_CACHE_ID_COOKIE } from "./cookie-names.ts"

const day = 60 * 60 * 24

// Lax keeps buyers signed in when they follow a product link from email.
// These cookies are consumed by the proxy or server actions, never browser JS.
export function serverCookieOptions(
  lifetime: "session" | "cache" | "cartLink" | "account" | "clear"
) {
  const maxAge = { session: undefined, cache: day, cartLink: day, account: 7 * day, clear: 0 }
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: maxAge[lifetime],
  }
}

// Apply to the final response, including redirects and rewritten pages.
export function setCacheCookie(response: NextResponse, cacheId: string) {
  response.cookies.set(WHOLESALE_CACHE_ID_COOKIE, cacheId, serverCookieOptions("cache"))
}
