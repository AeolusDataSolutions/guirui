import { retrieveCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import type { HttpTypes } from "@medusajs/types"
import { getTranslations } from "next-intl/server"
import ProductPrice from "../product-price"
import Thumbnail from "../thumbnail"
import PreviewAddToCart from "./preview-add-to-cart"

export default async function ProductPreview({
  product,
  isFeatured,
  region,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
}) {
  const [customer, t] = await Promise.all([
    retrieveCustomer(),
    getTranslations("Product"),
  ])
  const access = companyAccess(customer)
  const inventoryQuantity =
    product.variants?.reduce(
      (total, variant) => total + (variant.inventory_quantity ?? 0),
      0
    ) ?? 0

  return (
    <article
      data-testid="product-wrapper"
      className="flex h-full flex-col gap-4 border border-mist bg-paper-light p-4"
    >
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="group space-y-4"
      >
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          alt={product.title}
          size="square"
          isFeatured={isFeatured}
        />
        <h2
          className="text-base font-medium group-hover:underline"
          data-testid="product-title"
        >
          {product.title}
        </h2>
      </LocalizedClientLink>
      <ProductPrice
        product={product}
        access={access}
        currencyCode={region.currency_code}
      />
      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="text-xs text-ink-muted">
          {t("inventory", { count: inventoryQuantity })}
        </span>
        {access === "approved" && (
          <PreviewAddToCart product={product} region={region} />
        )}
      </div>
    </article>
  )
}
