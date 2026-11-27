const retailOrigin = (
  process.env.NEXT_PUBLIC_RETAIL_URL || "https://guiruimatcha.com"
).replace(/\/+$/, "")

export const retailLinks = {
  home: retailOrigin,
  returns: `${retailOrigin}/policies/returns`,
  shipping: `${retailOrigin}/policies/shipping`,
  privacy: `${retailOrigin}/policies/privacy`,
  terms: `${retailOrigin}/policies/terms`,
  contact: `${retailOrigin}/contact`,
  faq: `${retailOrigin}/faq`,
}
