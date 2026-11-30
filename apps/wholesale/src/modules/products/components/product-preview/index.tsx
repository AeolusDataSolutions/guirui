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
  region,
}: {
  product: HttpTypes.StoreProduct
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
      className="flex h-full min-w-0 flex-col gap-2"
    >
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="group block space-y-3"
      >
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          size="square"
          className="bg-paper-deep"
          type="full"
        />
        <h2
          className="font-serif text-storefront-card tracking-[-0.02em] underline-offset-4 group-hover:underline small:text-storefront-card-lg"
          data-testid="product-title"
        >
          {product.title}
        </h2>
      </LocalizedClientLink>
      <p className="text-storefront-small text-ink-muted">
        {t("inventory", { count: inventoryQuantity })}
      </p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ProductPrice
          product={product}
          access={access}
          currencyCode={region.currency_code}
        />
        {access === "approved" && (
          <PreviewAddToCart product={product} region={region} />
        )}
      </div>
    </article>
  )
}
