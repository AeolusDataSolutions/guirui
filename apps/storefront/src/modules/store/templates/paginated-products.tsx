import { listProductsWithSort } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { OptionValueIds } from "@lib/util/product-option-filters"
import { canonicalUrl, serializeJsonLd } from "@lib/util/seo"
import ProductPreview from "@modules/products/components/product-preview"
import { Pagination } from "@modules/store/components/pagination"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

const PRODUCT_LIMIT = 12

type PaginatedProductsParams = {
  limit: number
  collection_id?: string[]
  handle?: string[]
  category_id?: string[]
  id?: string[]
  order?: string
}

export default async function PaginatedProducts({
  sortBy,
  page,
  collectionId,
  productHandles,
  categoryId,
  productsIds,
  countryCode,
  optionValueIds,
  headingAs = "h3",
}: {
  sortBy?: SortOptions
  page: number
  collectionId?: string
  productHandles?: string[]
  categoryId?: string
  productsIds?: string[]
  countryCode: string
  optionValueIds?: OptionValueIds
  headingAs?: "h2" | "h3"
}) {
  const queryParams: PaginatedProductsParams = {
    limit: 12,
  }

  if (productHandles) {
    queryParams.handle = productHandles
  } else if (collectionId) {
    queryParams.collection_id = [collectionId]
  }

  if (categoryId) {
    queryParams["category_id"] = [categoryId]
  }

  if (productsIds) {
    queryParams["id"] = productsIds
  }

  if (sortBy === "created_at") {
    queryParams["order"] = "created_at"
  }

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  const {
    response: { products, count },
  } = await listProductsWithSort({
    page,
    queryParams,
    sortBy,
    countryCode,
    optionValueIds,
  })

  const totalPages = Math.ceil(count / PRODUCT_LIMIT)

  if (!products.length) {
    return (
      <p
        className="py-16 text-center text-sm text-ink-muted"
        data-testid="no-products"
      >
        No products matched these filters.
      </p>
    )
  }

  return (
    <>
      {categoryId && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd({
              "@context": "https://schema.org",
              "@type": "ItemList",
              itemListElement: products.map((product, index) => ({
                "@type": "ListItem",
                position: (page - 1) * PRODUCT_LIMIT + index + 1,
                name: product.title,
                url: canonicalUrl(`/products/${product.handle}`, countryCode),
              })),
            }),
          }}
        />
      )}
      <ul
        className="grid grid-cols-2 w-full small:grid-cols-3 gap-x-4 gap-y-10 small:gap-x-8 small:gap-y-12"
        data-testid="products-list"
      >
        {products.map((p, index) => (
          <li key={p.id}>
            <ProductPreview
              product={p}
              region={region}
              priority={index < 3}
              headingAs={headingAs}
            />
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <Pagination
          data-testid="product-pagination"
          page={page}
          totalPages={totalPages}
        />
      )}
    </>
  )
}
