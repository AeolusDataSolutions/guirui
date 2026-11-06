/**
 * Builds a carrier tracking link for a fulfillment label.
 *
 * Preference order: the label's own tracking_url (when it is an http(s) URL),
 * then a template for the configured carrier, otherwise undefined.
 */

export type TrackingLabel = {
  tracking_number?: string | null
  tracking_url?: string | null
}

const CARRIER_TEMPLATES: Record<string, (trackingNumber: string) => string> = {
  usps: (n) => `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`,
  ups: (n) => `https://www.ups.com/track?tracknum=${n}`,
  canada_post: (n) =>
    `https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=${n}`,
}

function httpUrlOrUndefined(value: string): string | undefined {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:" ? value : undefined
  } catch {
    return undefined
  }
}

export function trackingUrl(
  label: TrackingLabel,
  carrier: string | null | undefined = process.env.SHIPPING_CARRIER
): string | undefined {
  const labelUrl = label.tracking_url?.trim()
  if (labelUrl) {
    const valid = httpUrlOrUndefined(labelUrl)
    if (valid) {
      return valid
    }
  }

  const trackingNumber = label.tracking_number?.trim()
  const template = CARRIER_TEMPLATES[(carrier ?? "").trim().toLowerCase()]
  if (!trackingNumber || !template) {
    return undefined
  }
  return template(encodeURIComponent(trackingNumber))
}
