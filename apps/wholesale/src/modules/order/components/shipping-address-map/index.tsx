import {
  buildShippingMapUrls,
  type MappableAddress,
} from "@/lib/util/shipping-map"

export default function ShippingAddressMap({
  address,
}: {
  address?: MappableAddress | null
}) {
  const map = buildShippingMapUrls(address)
  if (!map) {
    return null
  }

  return (
    <div
      className="mb-6 overflow-hidden border border-mist bg-paper-deep"
      data-testid="shipping-address-map"
    >
      <iframe
        src={map.embedUrl}
        title="Delivery address map"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-[220px] w-full border-0 small:h-[260px]"
      />
      <div className="flex items-center justify-between gap-4 border-t border-mist bg-paper px-4 py-2.5 text-xs text-ink-muted">
        <span className="truncate">{map.query}</span>
        <a
          href={map.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-ink underline underline-offset-4 transition-colors hover:text-matcha"
        >
          Open in Maps
        </a>
      </div>
    </div>
  )
}
