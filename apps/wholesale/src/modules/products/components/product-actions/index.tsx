import type { CompanyAccess } from "@/lib/util/company-status"
import { listOrderedSamples } from "@/lib/data/samples"
import { listPriceBreaks } from "@/lib/data/price-breaks"
import { isOrderable } from "@/lib/util/price-visibility"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import { isSampleProduct } from "@/lib/util/samples"
import { standingOrdersEnabled } from "@/lib/util/standing-order"
import type { HttpTypes } from "@medusajs/types"
import { getTranslations } from "next-intl/server"
import ProductPrice from "../product-price"
import ProductVariantsTable from "../product-variants-table"

export default async function ProductActions({
  product,
  region,
  access,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  access: CompanyAccess
}) {
  const canOrder =
    access === "approved" && Boolean(product.variants?.some(isOrderable))
  const isSample = isSampleProduct(product)
  const showStandingOrderNote = !isSample && standingOrdersEnabled()
  const [priceBreaks, orderedSampleIds, tStandingOrder] = await Promise.all([
    canOrder && !isSample
      ? listPriceBreaks(
          (product.variants ?? []).map(({ id }) => id),
          region.id
        )
      : {},
    canOrder && isSample ? listOrderedSamples() : [],
    showStandingOrderNote ? getTranslations("StandingOrder") : Promise.resolve(null),
  ])

  return (
    <div className="flex w-full flex-col gap-y-4">
      {!canOrder && (
        <ProductPrice
          product={product}
          access={access}
          currencyCode={region.currency_code}
        />
      )}
      {canOrder && (
        <ProductVariantsTable
          product={product}
          region={region}
          priceBreaks={priceBreaks}
          orderedSampleIds={orderedSampleIds}
        />
      )}
      {showStandingOrderNote && tStandingOrder && (
        <p
          className="text-storefront-small text-ink-muted"
          data-testid="standing-order-product-note"
        >
          {tStandingOrder("productNote")}
        </p>
      )}
      {!isSample && <FaireDirectLink />}
    </div>
  )
}
