import type { CompanyAccess } from "@/lib/util/company-status"
import type { HttpTypes } from "@medusajs/types"
import ProductPrice from "../product-price"
import ProductVariantsTable from "../product-variants-table"

export default function ProductActions({
  product,
  region,
  access,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  access: CompanyAccess
}) {
  return (
    <div className="flex w-full flex-col gap-y-4">
      <ProductPrice
        product={product}
        access={access}
        currencyCode={region.currency_code}
      />
      {access === "approved" && (
        <ProductVariantsTable product={product} region={region} />
      )}
    </div>
  )
}
