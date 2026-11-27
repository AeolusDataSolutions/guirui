const DEFAULT_WHOLESALE_URL = "https://wholesale.guiruimatcha.com"
const EXTERNAL_HREF_RE = /^https?:\/\//

/**
 * Builds an absolute URL on the wholesale site.
 * Falls back to the production wholesale host when NEXT_PUBLIC_WHOLESALE_URL is unset.
 */
export function wholesaleUrl(path: string, countryCode?: string): string {
  const rawBase = process.env.NEXT_PUBLIC_WHOLESALE_URL
  const base = (rawBase?.trim() || DEFAULT_WHOLESALE_URL).replace(/\/+$/, "")
  const cleanCountry = countryCode?.trim().replace(/^\/+|\/+$/g, "")
  const prefix = cleanCountry ? `/${cleanCountry}` : ""
  const cleanPath = path ? `/${path.replace(/^\/+/, "")}` : ""
  return `${base}${prefix}${cleanPath}`
}

export function isExternalHref(href: string): boolean {
  return EXTERNAL_HREF_RE.test(href)
}
