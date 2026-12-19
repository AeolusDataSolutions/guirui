import { shippedParcels } from "@/lib/util/order-tracking"
import LocalDate from "@/modules/common/components/local-date"
import { HttpTypes } from "@medusajs/types"

const ParcelTracking = ({ order }: { order: HttpTypes.StoreOrder }) => {
  const parcels = shippedParcels(order.fulfillments)

  if (!parcels.length) {
    return null
  }

  return (
    <section
      className="border-b border-mist pb-10"
      data-testid="parcel-tracking"
      aria-labelledby="parcel-tracking-heading"
    >
      <h2
        id="parcel-tracking-heading"
        className="editorial-heading mb-6 text-storefront-mobile-heading"
      >
        Tracking
      </h2>
      <ol className="flex flex-col gap-5 font-sans text-sm text-ink-soft">
        {parcels.map((parcel, index) => (
          <li key={parcel.id} className="flex flex-col gap-1">
            {parcels.length > 1 && (
              <span className="label-eyebrow mb-1">Parcel {index + 1}</span>
            )}
            <span>
              Shipped <LocalDate value={parcel.shippedAt} />
            </span>
            {parcel.deliveredAt && (
              <span>
                Delivered <LocalDate value={parcel.deliveredAt} />
              </span>
            )}
            {parcel.tracking.map((label) => (
              <span
                key={`${label.number}-${label.url}`}
                className="flex flex-wrap items-baseline gap-x-3"
              >
                {label.number && (
                  <span className="break-all text-ink">
                    Tracking number {label.number}
                  </span>
                )}
                {label.url && (
                  <a
                    href={label.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-matcha underline underline-offset-4 transition-colors hover:text-matcha-dark"
                    data-testid="tracking-link"
                  >
                    Track your parcel
                  </a>
                )}
              </span>
            ))}
          </li>
        ))}
      </ol>
    </section>
  )
}

export default ParcelTracking
