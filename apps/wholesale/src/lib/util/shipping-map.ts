export type MappableAddress = {
  address_1?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
}

export type ShippingMapUrls = {
  query: string
  embedUrl: string
  externalUrl: string
}

export function formatShippingAddressQuery(
  address?: MappableAddress | null
): string | null {
  if (!address) {
    return null
  }

  const street = address.address_1?.trim()
  const city = address.city?.trim()
  if (!street && !city) {
    return null
  }

  const parts = [
    street,
    city,
    address.province?.trim(),
    address.postal_code?.trim(),
    address.country_code?.trim().toUpperCase(),
  ].filter((part): part is string => Boolean(part))

  return parts.length > 0 ? parts.join(", ") : null
}

export function buildShippingMapUrls(
  address?: MappableAddress | null
): ShippingMapUrls | null {
  const query = formatShippingAddressQuery(address)
  if (!query) {
    return null
  }

  const encoded = encodeURIComponent(query)
  return {
    query,
    embedUrl: `https://www.google.com/maps?q=${encoded}&z=15&output=embed`,
    externalUrl: `https://www.google.com/maps/search/?api=1&query=${encoded}`,
  }
}
