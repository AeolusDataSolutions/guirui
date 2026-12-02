import { retrieveCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import { isOrderable, priceView } from "@/lib/util/price-visibility"
import { isProductInStock } from "@/lib/util/inventory"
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
  // The button on the card adds the first variant.
  const [firstVariant] = product.variants ?? []
  const canOrder =
    access === "approved" && Boolean(firstVariant && isOrderable(firstVariant))

  // The sample box is limited, and its page says whether it was already ordered.
  const isFree = canOrder && priceView(access, firstVariant).kind === "free"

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
        {t(isProductInStock(product) ? "inStock" : "outOfStock")}
      </p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ProductPrice
          product={product}
          access={access}
          currencyCode={region.currency_code}
        />
        {canOrder &&
          (isFree ? (
            <LocalizedClientLink
              href={`/products/${product.handle}`}
              className="text-storefront-small underline underline-offset-4 hover:text-matcha"
            >
              {t("viewSampleBox")}
            </LocalizedClientLink>
          ) : (
            <PreviewAddToCart product={product} region={region} />
          ))}
      </div>
    </article>
  )
}
