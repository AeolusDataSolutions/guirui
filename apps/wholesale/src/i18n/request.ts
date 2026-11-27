import { getLocale } from "@/lib/data/locale-actions"
import { type AbstractIntlMessages } from "next-intl"
import { getRequestConfig } from "next-intl/server"
import { headers } from "next/headers"
import enUS from "../../messages/en-US.json"
import { countryCodeHeader, resolveLocale } from "./locales"

function mergeMessages(
  defaults: AbstractIntlMessages,
  overrides: AbstractIntlMessages
): AbstractIntlMessages {
  const merged = { ...defaults }

  for (const [key, value] of Object.entries(overrides)) {
    const defaultValue = defaults[key]
    merged[key] =
      typeof value === "object" && typeof defaultValue === "object"
        ? mergeMessages(defaultValue, value)
        : value
  }

  return merged
}

export default getRequestConfig(async () => {
  const [cookieLocale, requestHeaders] = await Promise.all([
    getLocale(),
    headers(),
  ])
  const locale = resolveLocale(
    cookieLocale,
    requestHeaders.get(countryCodeHeader)
  )
  const messages =
    locale === "en-US"
      ? enUS
      : mergeMessages(
          enUS,
          (await import(`../../messages/${locale}.json`)).default
        )

  return { locale, messages }
})
