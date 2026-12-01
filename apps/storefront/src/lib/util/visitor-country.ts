/** Remembers the country a shopper picked in the region switch. */
export const COUNTRY_COOKIE = "_guirui_country"

/** Set by Cloudflare to the visitor's country ("XX" unknown, "T1" Tor). */
export const VISITOR_COUNTRY_HEADER = "cf-ipcountry"

type CountrySources = {
  available: ReadonlySet<string>
  fromUrl?: string | null
  chosen?: string | null
  visitor?: string | null
  fallback: string
}

/**
 * The region to show: the one in the address, then the one the shopper chose,
 * then the one they are in, then the store default.
 */
export function resolveCountry({
  available,
  fromUrl,
  chosen,
  visitor,
  fallback,
}: CountrySources): string | undefined {
  return (
    [fromUrl, chosen, visitor, fallback]
      .map((code) => code?.toLowerCase())
      .find((code) => code && available.has(code)) ??
    available.values().next().value
  )
}
