"use server"

import { sdk } from "@lib/config"
import { getCacheOptions } from "./cookies"

export type Locale = {
  code: string
  name: string
}

const DEFAULT_LOCALES: Locale[] = [
  { code: "en-US", name: "English (US)" },
  { code: "en-CA", name: "English (Canada)" },
  { code: "fr-CA", name: "Français (Canada)" },
]

/**
 * Fetches available locales from the backend.
 * Falls back to US and Canada locales if the endpoint returns 404 or empty.
 */
export const listLocales = async (): Promise<Locale[] | null> => {
  const next = {
    ...(await getCacheOptions("locales")),
  }

  return sdk.client
    .fetch<{ locales: Locale[] }>(`/store/locales`, {
      method: "GET",
      next,
      cache: "force-cache",
    })
    .then(({ locales }) => (locales && locales.length > 0 ? locales : DEFAULT_LOCALES))
    .catch(() => DEFAULT_LOCALES)
}
