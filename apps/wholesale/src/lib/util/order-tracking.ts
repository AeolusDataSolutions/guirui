type DateLike = string | Date

export type TrackedFulfillment = {
  id: string
  shipped_at?: DateLike | null
  delivered_at?: DateLike | null
  canceled_at?: DateLike | null
  labels?:
    | ({ tracking_number?: string | null; tracking_url?: string | null } | null)[]
    | null
}

export type Parcel = {
  id: string
  shippedAt: DateLike
  deliveredAt: DateLike | null
  tracking: { number: string | null; url: string | null }[]
}

/** Staff can save a label with no link, which Medusa stores as "#" or "". */
const webUrl = (value?: string | null): string | null => {
  const url = value?.trim() ?? ""
  return /^https?:\/\/\S+$/i.test(url) ? url : null
}

/** The parcels a buyer can follow: shipped, and not canceled since. */
export const shippedParcels = (
  fulfillments?: (TrackedFulfillment | null)[] | null
): Parcel[] =>
  (fulfillments ?? []).flatMap((fulfillment) => {
    if (!fulfillment?.shipped_at || fulfillment.canceled_at) return []
    const tracking = (fulfillment.labels ?? [])
      .map((label) => ({
        number: label?.tracking_number?.trim() || null,
        url: webUrl(label?.tracking_url),
      }))
      .filter((label) => label.number || label.url)
    return [
      {
        id: fulfillment.id,
        shippedAt: fulfillment.shipped_at,
        deliveredAt: fulfillment.delivered_at ?? null,
        tracking,
      },
    ]
  })
