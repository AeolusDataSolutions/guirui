export const retailOrigin = (
  process.env.NEXT_PUBLIC_RETAIL_URL || "https://guiruimatcha.com"
).replace(/\/+$/, "")

const DEFAULT_COUNTRY_CODE = (
  process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"
).toLowerCase()

const COUNTRY_CODE_RE = /^[a-z]{2}$/

export function getRetailLinks(countryCode?: string) {
  const clean = countryCode?.trim().toLowerCase()
  const code = clean && COUNTRY_CODE_RE.test(clean) ? clean : DEFAULT_COUNTRY_CODE
  const base = `${retailOrigin}/${code}`

  return {
    home: base,
    returns: `${base}/policies/returns`,
    shipping: `${base}/policies/shipping`,
    privacy: `${base}/policies/privacy`,
    terms: `${base}/policies/terms`,
    contact: `${base}/contact`,
    faq: `${base}/faq`,
  }
}

export const retailLinks = getRetailLinks()
