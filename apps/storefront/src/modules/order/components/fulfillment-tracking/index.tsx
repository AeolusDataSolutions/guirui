import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"

export type TrackingFulfillment = {
  id: string
  shipped_at?: DateLike | null
  delivered_at?: DateLike | null
  canceled_at?: DateLike | null
  labels?: { tracking_number?: string | null; tracking_url?: string | null }[]
}

/** Medusa types dates as Date; the guest endpoint sends ISO strings. */
export type DateLike = string | Date

export const formatOrderDate = (value: DateLike) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })

const toIso = (value: DateLike) => new Date(value).toISOString()

const FulfillmentTracking = ({
  fulfillments,
  className,
}: {
  fulfillments?: TrackingFulfillment[] | null
  className?: string
}) => {
  const shipped = (fulfillments ?? []).filter(
    (f) => f.shipped_at && !f.canceled_at
  )

  if (!shipped.length) {
    return null
  }

  return (
    <section
      className={clx("flex flex-col gap-y-3", className)}
      data-testid="fulfillment-tracking"
      aria-labelledby="tracking-heading"
    >
      <Eyebrow>Shipping</Eyebrow>
      <h2 id="tracking-heading" className="editorial-heading text-storefront-mobile-heading">
        Tracking
      </h2>
      <ol className="flex flex-col gap-y-3">
        {shipped.map((fulfillment, index) => {
          const labels = (fulfillment.labels ?? []).filter(
            (label) => label.tracking_number || label.tracking_url
          )

          return (
            <li
              key={fulfillment.id}
              className="border-t border-mist pt-4 flex flex-col gap-y-2 font-sans text-sm text-ink-soft"
            >
              <span className="font-serif text-base text-ink">
                Parcel {index + 1}
              </span>
              <span>
                Shipped{" "}
                <time dateTime={toIso(fulfillment.shipped_at!)}>
                  {formatOrderDate(fulfillment.shipped_at!)}
                </time>
              </span>
              {fulfillment.delivered_at ? (
                <span>
                  Delivered{" "}
                  <time dateTime={toIso(fulfillment.delivered_at)}>
                    {formatOrderDate(fulfillment.delivered_at)}
                  </time>
                </span>
              ) : null}
              {labels.map((label, labelIndex) => (
                <span
                  key={`${fulfillment.id}-${labelIndex}`}
                  className="flex flex-wrap gap-x-3 items-baseline"
                >
                  {label.tracking_number ? (
                    <span className="text-ink text-storefront-small">
                      Tracking number {label.tracking_number}
                    </span>
                  ) : null}
                  {label.tracking_url ? (
                    <a
                      href={label.tracking_url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4 text-matcha hover:text-matcha-dark transition-colors"
                      data-testid="tracking-link"
                    >
                      Track your parcel
                    </a>
                  ) : null}
                </span>
              ))}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default FulfillmentTracking
