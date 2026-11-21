import { buildProductJsonLd, serializeJsonLd } from "@lib/util/seo"
import { HttpTypes } from "@medusajs/types"

/** schema.org Product + Offer data for rich results. */
export default function ProductJsonLd({
  product,
}: {
  product: HttpTypes.StoreProduct
}) {
  return (
    <script
      type="application/ld+json"
      // serializeJsonLd escapes "<" so the payload cannot close the tag.
      dangerouslySetInnerHTML={{
        __html: serializeJsonLd(buildProductJsonLd(product)),
      }}
    />
  )
}
