export function faireDirectUrl(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) {
    return null
  }

  try {
    const url = new URL(trimmed)
    if (url.protocol !== "https:" || url.username || url.password) {
      return null
    }
    if (url.hostname === "faire.com") {
      url.hostname = "www.faire.com"
    }
    return url.href
  } catch {
    return null
  }
}

/**
 * The Faire shop for a buyer's country. The two shops are separate (LEON-377):
 * the US shop doesn't ship to Canada, so Canada has no link until it has its own.
 */
export function faireDirectUrlFor(
  countryCode: string | null | undefined,
  urls: { us: string | undefined; ca: string | undefined }
): string | null {
  return faireDirectUrl(countryCode?.toLowerCase() === "ca" ? urls.ca : urls.us)
}
