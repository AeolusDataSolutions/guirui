import { preparePagePolicy } from "../page-policy"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

import {
  ATTRIBUTION_COOKIE,
  decodeAttribution,
  encodeAttribution,
  extractTouchFromRequest,
  mergeAttribution,
} from "./lib/util/attribution"
import {
  REF_COOKIE,
  REF_MAX_AGE_SECONDS,
  splitReferral,
} from "./lib/util/referral"
import {
  MARKDOWN_BYPASS_HEADER,
  appendVaryAccept,
  isMarkdownEligiblePath,
  wantsMarkdown,
} from "./lib/util/markdown-negotiation"
import {
  COUNTRY_COOKIE,
  resolveCountry,
  VISITOR_COUNTRY_HEADER,
} from "./lib/util/visitor-country"

const BACKEND_URL = process.env.MEDUSA_INTERNAL_BACKEND_URL || process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (!BACKEND_URL) {
    throw new Error(
      "Middleware.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a NEXT_PUBLIC_MEDUSA_BACKEND_URL environment variable."
    )
  }

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    // Fetch regions from Medusa. We can't use the JS client here because middleware is running on Edge and the client needs a Node environment.
    const response = await fetch(`${BACKEND_URL}/store/regions`, {
      method: "GET",
      headers: {
        "x-publishable-api-key": PUBLISHABLE_API_KEY!,
      },
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
      cache: "force-cache",
    })

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`)
    }

    const json = await response.json()

    const { regions } = json

    if (!regions?.length) {
      return new Map<string, HttpTypes.StoreRegion>()
    }

    // Create a map of country codes to regions.
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2 ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

/**
 * Middleware to handle region selection and onboarding status.
 */
export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  const regionMap = await getRegionMap(cacheId)
  const countryCode = resolveCountry({
    available: new Set(regionMap.keys()),
    fromUrl: request.nextUrl.pathname.split("/")[1],
    chosen: request.cookies.get(COUNTRY_COOKIE)?.value,
    visitor: request.headers.get(VISITOR_COUNTRY_HEADER),
    fallback: DEFAULT_REGION,
  })

  // if the country code is available, use it, otherwise use the default region
  const country = countryCode || DEFAULT_REGION
  const firstPathSegment = request.nextUrl.pathname.split("/")[1]?.toLowerCase()
  const urlHasCountry = firstPathSegment === country.toLowerCase()

  const referral = splitReferral(request.nextUrl.searchParams)

  const skipAttribution =
    request.nextUrl.pathname.startsWith("/api") ||
    request.nextUrl.pathname.startsWith("/ingest") ||
    request.nextUrl.pathname.includes("/feeds/")
  const existingAttr = skipAttribution
    ? null
    : decodeAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value)
  const { touch, hasSignal } = skipAttribution
    ? { touch: null, hasSignal: false }
    : extractTouchFromRequest({
        pathname: request.nextUrl.pathname,
        searchParams: request.nextUrl.searchParams,
        referer: request.headers.get("referer"),
        currentHost: request.nextUrl.hostname,
      })
  const attrResult =
    touch && !skipAttribution
      ? mergeAttribution(existingAttr, touch, hasSignal)
      : { next: existingAttr, changed: false }
  const setAttrCookie = (res: NextResponse) => {
    if (attrResult.changed && attrResult.next) {
      res.cookies.set(ATTRIBUTION_COOKIE, encodeAttribution(attrResult.next), {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      })
    }
    return res
  }

  if (referral.present) {
    // One redirect that drops `ref` and, if needed, adds the country.
    const path = urlHasCountry
      ? request.nextUrl.pathname
      : `/${country}${request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname}`
    const response = NextResponse.redirect(
      `${request.nextUrl.origin}${path}${referral.search}`,
      307
    )
    response.headers.set("Cache-Control", "private, no-store")
    if (referral.code) {
      // Last click wins: overwrites any earlier code.
      response.cookies.set(REF_COOKIE, referral.code, {
        path: "/",
        maxAge: REF_MAX_AGE_SECONDS,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      })
    }
    if (!cacheIdCookie) {
      response.cookies.set("_medusa_cache_id", cacheId, {
        maxAge: 60 * 60 * 24,
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      })
    }
    return setAttrCookie(response)
  }

  const shouldServeMarkdown =
    wantsMarkdown(
      request.headers.get("accept"),
      request.headers.get(MARKDOWN_BYPASS_HEADER)
    ) && isMarkdownEligiblePath(request.nextUrl.pathname)

  if (urlHasCountry) {
    if (shouldServeMarkdown) {
      const targetPath = `${request.nextUrl.pathname}${request.nextUrl.search}`
      const markdownUrl = new URL(
        `/api/markdown?path=${encodeURIComponent(targetPath)}`,
        request.url
      )
      const response = NextResponse.rewrite(markdownUrl)
      if (!cacheIdCookie) {
        response.cookies.set("_medusa_cache_id", cacheId, {
          path: "/",
          maxAge: 60 * 60 * 24,
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        })
      }
      return setAttrCookie(response)
    }

    const headers = new Headers(request.headers)
    const policy = preparePagePolicy(headers)
    const response = NextResponse.next({ request: { headers } })
    response.headers.set("Content-Security-Policy", policy)
    appendVaryAccept(response.headers)
    if (!cacheIdCookie || attrResult.changed) {
      if (!cacheIdCookie) {
        response.cookies.set("_medusa_cache_id", cacheId, {
          path: "/",
          maxAge: 60 * 60 * 24,
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        })
      }
      return setAttrCookie(response)
    }
    return response
  }

  // if the url doesn't have the country, redirect to it (or rewrite for markdown agents)
  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname
  const queryString = request.nextUrl.search || ""

  if (shouldServeMarkdown) {
    const targetPath = `/${country}${redirectPath}${queryString}`
    const markdownUrl = new URL(
      `/api/markdown?path=${encodeURIComponent(targetPath)}`,
      request.url
    )
    const response = NextResponse.rewrite(markdownUrl)
    return setAttrCookie(response)
  }

  const redirectUrl = `${request.nextUrl.origin}/${country}${redirectPath}${queryString}`

  // The target depends on the visitor, so it must not be cached for others.
  const response = NextResponse.redirect(redirectUrl, 307)
  response.headers.set("Cache-Control", "private, no-store")
  appendVaryAccept(response.headers)
  return setAttrCookie(response)
}

export const config = {
  matcher: [
    "/((?!api|ingest|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
