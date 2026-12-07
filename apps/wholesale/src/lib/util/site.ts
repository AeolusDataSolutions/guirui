import "server-only"
import type { Metadata } from "next"
import { headers } from "next/headers"

export const STORE_NAME = "Guirui Matcha Wholesale"

export const HOME_META_DESCRIPTION =
  "Direct from our family’s Fanjing Mountain tea garden: 1 kg wholesale matcha and roasted hojicha for cafés, bakeries and kitchens in the US and Canada."

export function buildWholesaleOpenGraph({
  origin,
  countryCode,
  path = "",
  title,
  description,
  type = "website",
  publishedTime,
  modifiedTime,
  images,
}: {
  origin: string
  countryCode: string
  path?: string
  title: string
  description: string
  type?: "website" | "article"
  publishedTime?: string
  modifiedTime?: string
  images?: NonNullable<Metadata["openGraph"]>["images"]
}): NonNullable<Metadata["openGraph"]> {
  const cleanOrigin = origin.replace(/\/+$/, "")
  const trimmedPath = path.replace(/^\/+|\/+$/g, "")
  const suffix = trimmedPath ? `/${trimmedPath}` : ""

  return {
    siteName: "Guirui Matcha",
    type,
    title,
    description,
    url: `${cleanOrigin}/${countryCode}${suffix}`,
    images: images ?? [
      {
        url: "/opengraph-image.jpg",
        width: 1200,
        height: 630,
        alt: STORE_NAME,
      },
    ],
    ...(type === "article" && publishedTime ? { publishedTime } : {}),
    ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
  }
}

export const DEFAULT_COUNTRY_CODE = (
  process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"
).toLowerCase()

const configuredUrl = () => process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "")

const originFromHeaders = (get: (name: string) => string | null) => {
  const host = (get("x-forwarded-host") ?? get("host"))?.split(",")[0].trim()
  if (!host) {
    return undefined
  }
  const proto = get("x-forwarded-proto")?.split(",")[0].trim() || "https"
  return `${proto}://${host}`
}

export const getRequestOrigin = (request: Request): string =>
  configuredUrl() ||
  originFromHeaders((name) => request.headers.get(name)) ||
  new URL(request.url).origin

/** Origin for absolute URLs in server components (canonical, JSON-LD, OpenGraph). */
export const getSiteOrigin = async (): Promise<string> => {
  const configured = configuredUrl()
  if (configured) {
    return configured
  }
  const requestHeaders = await headers()
  return (
    originFromHeaders((name) => requestHeaders.get(name)) ||
    "http://localhost:8001"
  )
}

export const listCountryCodes = (
  regions: { countries?: { iso_2?: string | null }[] | null }[]
): string[] =>
  regions.flatMap((region) =>
    (region.countries ?? [])
      .map((country) => country.iso_2?.toLowerCase())
      .filter((code): code is string => Boolean(code))
  )

export const getDefaultCountryCode = (
  regions: { countries?: { iso_2?: string | null }[] | null }[]
) => {
  const codes = listCountryCodes(regions)
  return codes.includes(DEFAULT_COUNTRY_CODE) ? DEFAULT_COUNTRY_CODE : codes[0]
}
