import { Suspense } from "react"

import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import { HttpTypes } from "@medusajs/types"
import { OptionValueIds } from "@lib/util/product-option-filters"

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

  const collectionMeta: Record<
    string,
    { badge: string; subtitle: string; description: string }
  > = {
    "the-ladder": {
      badge: "The Ladder · 01 → 06",
      subtitle: "Five matcha grades and a roasted hojicha",
      description:
        "Named for the climb up Fanjing Mountain, from 01 Mist, a bright latte grade, to 05 Summit, our smallest reserve pick, plus 06 Ember hojicha. Every grade comes in a 30g tin or a 100g refill pouch.",
    },
    sets: {
      badge: "Sets & teaware",
      subtitle: "Start, share or refill",
      description:
        "The Flight sample box, the Ritual Starter, Tin + Refill bundles and our stoneware bowl with bamboo whisk.",
    },
  }

  const meta = collectionMeta[collection.handle]

  return (
    <div className="flex flex-col small:flex-row small:items-start py-6 content-container">
      <RefinementList sortBy={sort} hideOptionsPicker />
      <div className="w-full">
        <div className="mb-8 border-b border-ui-border-base pb-6">
          {meta?.badge && (
            <span className="inline-block px-3 py-1 mb-2 text-xs font-semibold tracking-wider uppercase bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200">
              {meta.badge}
            </span>
          )}
          <h1 className="text-3xl font-normal text-ui-fg-base tracking-tight">
            {collection.title}
          </h1>
          {meta?.subtitle && (
            <p className="text-sm font-medium text-ui-fg-subtle mt-1">
              {meta.subtitle}
            </p>
          )}
          {meta?.description && (
            <p className="text-sm text-ui-fg-muted mt-2 max-w-3xl leading-relaxed">
              {meta.description}
            </p>
          )}
        </div>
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
            countryCode={countryCode}
            optionValueIds={optionValueIds}
          />
        </Suspense>
      </div>
    </div>
  )
}
