import { Suspense } from "react"

import { teawareHandles } from "@lib/retail-catalog"
import { OptionValueIds } from "@lib/util/product-option-filters"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"

const COLLECTION_META: Record<
  string,
  { eyebrow: string; subtitle: string; description: string }
> = {
  sets: {
    eyebrow: "Collection",
    subtitle: "Tools for whisking tea",
    description:
      "The five-piece Ritual Preparation Set and a standalone Bamboo Whisk.",
  },
}

export default function CollectionTemplate({
  sortBy,
  collection,
  page,
  countryCode,
  optionValueIds,
}: {
  sortBy?: SortOptions
  collection: HttpTypes.StoreCollection
  page?: string
  countryCode: string
  optionValueIds?: OptionValueIds
}) {
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"
  const meta = COLLECTION_META[collection.handle]

  return (
    <div className="bg-paper">
      <div className="content-container py-12 small:py-16">
        <header className="mb-10 pb-8 border-b border-mist flex flex-col small:flex-row small:items-end justify-between gap-6">
          <div className="flex flex-col gap-3 max-w-2xl">
            <Eyebrow>{meta?.eyebrow ?? "Collection"}</Eyebrow>
            <h1 className="editorial-heading text-4xl xsmall:text-5xl small:text-6xl">
              {collection.handle === "sets" ? "Teaware" : collection.title}
            </h1>
            {meta?.subtitle && (
              <p className="text-base text-ink font-medium">{meta.subtitle}</p>
            )}
            {meta?.description && (
              <p className="text-sm small:text-base text-ink-soft leading-relaxed">
                {meta.description}
              </p>
            )}
          </div>

          <LocalizedClientLink
            href="/#lineup"
            className="font-mono text-xs uppercase tracking-[0.14em] text-ink-soft hover:text-matcha-dark border-b border-mist-strong hover:border-matcha-dark pb-1 transition-colors self-start small:self-end shrink-0"
          >
            All products →
          </LocalizedClientLink>
        </header>

        <div className="flex flex-col small:flex-row small:items-start gap-8 small:gap-12">
          <RefinementList sortBy={sort} hideOptionsPicker />
          <div className="w-full min-w-0">
            <Suspense
              fallback={
                <SkeletonProductGrid
                  numberOfProducts={collection.products?.length}
                />
              }
            >
              <PaginatedProducts
                sortBy={sort}
                page={pageNumber}
                collectionId={collection.id}
                productHandles={collection.handle === "sets" ? teawareHandles : undefined}
                countryCode={countryCode}
                optionValueIds={optionValueIds}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  )
}
