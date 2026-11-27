export const locales = ["en-US", "en-CA", "fr-CA"] as const

export type Locale = (typeof locales)[number]

export const countryCodeHeader = "x-wholesale-country-code"

export function defaultLocaleFor(countryCode: string | null): Locale {
  return countryCode?.toLowerCase() === "ca" ? "en-CA" : "en-US"
}

export function resolveLocale(
  cookieValue: string | null | undefined,
  countryCode: string | null
): Locale {
  return (
    locales.find((locale) => locale === cookieValue) ??
    defaultLocaleFor(countryCode)
  )
}
