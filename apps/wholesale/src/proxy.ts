import { preparePagePolicy } from "../page-policy"
import { countryCodeHeader } from "@/i18n/locales"
import {
  ATTRIBUTION_COOKIE,
  OUTREACH_ALIAS_HEADER,
  decodeAttribution,
  encodeAttribution,
  extractTouchFromRequest,
  matchOutreachAlias,
  mergeAttribution,
} from "@/lib/util/attribution"
import { isCatalogPath, isProductPath, signInPath } from "@/lib/util/catalog-access"
import {
  WHOLESALE_CACHE_ID_COOKIE,
  WHOLESALE_CART_COOKIE,
  WHOLESALE_JWT_COOKIE,
} from "@/lib/util/cookie-names"
import {
  MARKDOWN_BYPASS_HEADER,
  appendVaryAccept,
  isMarkdownEligiblePath,
  wantsMarkdown,
} from "@/lib/util/markdown-negotiation"
import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL =
  process.env.MEDUSA_INTERNAL_BACKEND_URL ||
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    const { regions } = await fetch(`${BACKEND_URL}/store/regions`, {
      headers: {
        "x-publishable-api-key": PUBLISHABLE_API_KEY!,
      },
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
    }).then(async (response) => {
      const json = await response.json()

      if (!response.ok) {
        throw new Error(json.message)
      }

      return json
    })

    if (!regions?.length) {
      throw new Error(
        "No regions found. Please set up regions in your Medusa Admin."
      )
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
 * Resolves the country code from the URL, falling back to the store default.
 * Not IP-based, so crawlers and AI agents get a stable redirect.
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode

    const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode
    } else if (regionMap.has(DEFAULT_REGION)) {
      countryCode = DEFAULT_REGION
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value
    }

    return countryCode
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "Proxy: Error getting the country code. Did you set up regions in your Medusa Admin and define a NEXT_PUBLIC_MEDUSA_BACKEND_URL environment variable?"
      )
    }
  }
}

async function setCacheId(request: NextRequest, response: NextResponse) {
  const cacheId = request.nextUrl.searchParams.get("_medusa_cache_id")

  if (cacheId) {
    return cacheId
  }

  const newCacheId = crypto.randomUUID()
  response.cookies.set(WHOLESALE_CACHE_ID_COOKIE, newCacheId, { maxAge: 60 * 60 * 24 })
  return newCacheId
}

/**
 * Middleware to handle region selection and cache id.
 */
export async function proxy(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const cartId = searchParams.get("cart_id")
  const checkoutStep = searchParams.get("step")
  const cacheIdCookie = request.cookies.get(WHOLESALE_CACHE_ID_COOKIE)
  const cartIdCookie = request.cookies.get(WHOLESALE_CART_COOKIE)

  let redirectUrl = request.nextUrl.href

  let response = NextResponse.redirect(redirectUrl, 307)

  // Set a cache id to invalidate the cache for this instance only
  const cacheId = await setCacheId(request, response)

  const regionMap = await getRegionMap(cacheId)

  const countryCode = regionMap && (await getCountryCode(request, regionMap))

  const urlHasCountryCode =
    countryCode === request.nextUrl.pathname.split("/")[1]

  const isRoot = request.nextUrl.pathname === "/" && countryCode && !cartId

  // Signed invitation links are never treated as outreach short links.
  const outreachAlias = searchParams.has("invite")
    ? null
    : matchOutreachAlias(request.nextUrl.pathname)

  const isPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch" ||
    request.nextUrl.searchParams.has("_rsc")

  const skipAttribution =
    request.method !== "GET" ||
    isPrefetch ||
    request.nextUrl.pathname.startsWith("/api") ||
    request.nextUrl.pathname.startsWith("/ingest") ||
    request.nextUrl.pathname.includes(".")
  const currentHost =
    (
      request.headers.get("x-forwarded-host") ?? request.headers.get("host")
    )
      ?.split(",")[0]
      .trim()
      .split(":")[0] || request.nextUrl.hostname
  const existingAttr = skipAttribution
    ? null
    : decodeAttribution(request.cookies.get(ATTRIBUTION_COOKIE)?.value)
  const { touch, hasSignal } = skipAttribution
    ? { touch: null, hasSignal: false }
    : extractTouchFromRequest({
        pathname: request.nextUrl.pathname,
        searchParams: request.nextUrl.searchParams,
        referer: request.headers.get("referer"),
        currentHost,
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

  // Serve the page directly instead of redirecting to set the cache cookie, and
  // serve the default region at "/", so cookieless agents and crawlers get content.
  if ((urlHasCountryCode && (!cartId || cartIdCookie)) || isRoot) {
    // The pages check the account too; redirecting here gives crawlers a plain
    // redirect and skips the work for visitors who aren't signed in at all.
    const { pathname, search } = request.nextUrl
    if (
      countryCode &&
      isCatalogPath(pathname) &&
      !isProductPath(pathname) &&
      !request.cookies.has(WHOLESALE_JWT_COOKIE)
    ) {
      const signIn = NextResponse.redirect(
        new URL(signInPath(countryCode, `${pathname}${search}`), request.url),
        307
      )
      signIn.headers.set("Cache-Control", "private, no-store")
      return setAttrCookie(signIn)
    }

    const requestHeaders = new Headers(request.headers)
    // Only the proxy may set this; never trust a client-supplied value.
    requestHeaders.delete(OUTREACH_ALIAS_HEADER)
    if (outreachAlias) {
      requestHeaders.set(OUTREACH_ALIAS_HEADER, outreachAlias.aliasPath)
    }
    if (countryCode) {
      requestHeaders.set(countryCodeHeader, countryCode)
    }
    const options = { request: { headers: requestHeaders } }
    const shouldServeMarkdown =
      !outreachAlias &&
      wantsMarkdown(
        request.headers.get("accept"),
        request.headers.get(MARKDOWN_BYPASS_HEADER)
      ) && isMarkdownEligiblePath(pathname)

    if (shouldServeMarkdown && countryCode) {
      const targetPath = isRoot ? `/${countryCode}` : `${pathname}${search}`
      const markdownUrl = new URL(
        `/api/markdown?path=${encodeURIComponent(targetPath)}`,
        request.url
      )
      const mdResponse = NextResponse.rewrite(markdownUrl, options)
      if (!cacheIdCookie) {
        mdResponse.cookies.set(WHOLESALE_CACHE_ID_COOKIE, cacheId, {
          maxAge: 60 * 60 * 24,
        })
      }
      return setAttrCookie(mdResponse)
    }

    const policy = preparePagePolicy(requestHeaders)
    const pageResponse = outreachAlias
      ? NextResponse.rewrite(new URL(outreachAlias.targetPath, request.url), options)
      : isRoot
        ? NextResponse.rewrite(new URL(`/${countryCode}`, request.url), options)
        : NextResponse.next(options)
    pageResponse.headers.set("Content-Security-Policy", policy)
    if (outreachAlias) {
      pageResponse.headers.set(
        "X-Robots-Tag",
        process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging"
          ? "noindex, nofollow"
          : "noindex, follow"
      )
    }
    appendVaryAccept(pageResponse.headers)
    if (!cacheIdCookie) {
      pageResponse.cookies.set(WHOLESALE_CACHE_ID_COOKIE, cacheId, {
        maxAge: 60 * 60 * 24,
      })
    }
    return setAttrCookie(pageResponse)
  }

  // check if the url is a static asset
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname

  const queryString = request.nextUrl.search ? request.nextUrl.search : ""

  // If no country code is set, we redirect to the relevant region.
  if (!urlHasCountryCode && countryCode) {
    redirectUrl = `${request.nextUrl.origin}/${countryCode}${redirectPath}${queryString}`
    response = NextResponse.redirect(`${redirectUrl}`, 307)
  }

  // If a cart_id is in the params, we set it as a cookie and redirect to the address step.
  if (cartId && !checkoutStep) {
    redirectUrl = `${redirectUrl}&step=address`
    response = NextResponse.redirect(`${redirectUrl}`, 307)
    response.cookies.set(WHOLESALE_CART_COOKIE, cartId, { maxAge: 60 * 60 * 24 })
  }

  return setAttrCookie(response)
}

export const config = {
  matcher: [
    "/((?!api|ingest|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
