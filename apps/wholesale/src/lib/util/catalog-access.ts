import type { CompanyAccess } from "./company-status.ts"

const CATALOG_SECTIONS = "store|products|categories|collections"
const CATALOG_PATHNAME = new RegExp(`^/[a-z]{2}/(?:${CATALOG_SECTIONS})(?:/|$)`, "i")
const PRODUCT_PATHNAME = /^\/[a-z]{2}\/products\/[^/]+\/?$/i
const RETURN_PATH = new RegExp(
  `^/[a-z]{2}/(?:${CATALOG_SECTIONS})(?:/[\\w%-]+)*/?(?:\\?[\\w%&=.+-]*)?$`
)

export const isCatalogPath = (pathname: string): boolean =>
  CATALOG_PATHNAME.test(pathname)

export const isProductPath = (pathname: string): boolean =>
  PRODUCT_PATHNAME.test(pathname)

export const canSeeCatalog = (access: CompanyAccess): boolean =>
  access === "approved" || access === "pending"

/** A catalog page to go back to after sign-in, or null for anything else. */
export const safeReturnPath = (value: unknown): string | null =>
  typeof value === "string" && RETURN_PATH.test(value) ? value : null

export const signInPath = (countryCode: string, returnTo: string): string => {
  const next = safeReturnPath(returnTo)
  const path = `/${countryCode}/account`
  return next ? `${path}?next=${encodeURIComponent(next)}` : path
}

/** The same catalog page on another country's site. */
export const inCountry = (path: string, countryCode: string): string =>
  path.replace(/^\/[a-z]{2}(?=\/)/, `/${countryCode}`)

/** Where to send a visitor who may not see the catalog; null if they may. */
export function catalogRedirect(
  access: CompanyAccess,
  countryCode: string,
  returnTo: string
): string | null {
  if (canSeeCatalog(access)) return null
  if (access === "no_company") return `/${countryCode}/apply`

  return access === "anonymous"
    ? signInPath(countryCode, returnTo)
    : `/${countryCode}/account`
}
