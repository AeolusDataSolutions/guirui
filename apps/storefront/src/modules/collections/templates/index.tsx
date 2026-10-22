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
    samples: {
      badge: "Discovery Flight · 20g Pouches",
      subtitle: "01–05 Discovery Series · High-Altitude Shaded Matcha",
      description:
        "Explore five distinct single-origin expressions from the misty slopes of Mount Fanjingshan (1,000–1,200m). Shaded 20–25 days and stone-milled to 1,500+ mesh, spanning from delicate florals to concentrated, velvety umami.",
    },
    ceremonial: {
      badge: "Pinnacle Reserve · First Harvest",
      subtitle: "Traditional Ceremonial Usucha Grade",
      description:
        "Hand-plucked tender spring shoots shaded under double-layer mats. Silky mouthfeel, vibrant emerald jade hue, zero bitterness, and deep L-theanine sweetness.",
    },
    hojicha: {
      badge: "Artisanal Roasted · Low Caffeine",
      subtitle: "Slow Porcelain-Roasted Green Tea Powder",
      description:
        "Single-ingredient roasted green tea powder (焙茶粉). Slow-roasted at high temperature over porcelain cylinders to produce a nutty, caramel, and woodsmoke aroma.",
    },
    teaware: {
      badge: "Mindful Ritual · Handcrafted",
      subtitle: "Artisan Ceramic Chawan Bowls & 100-Prong Whisks",
      description:
        "Essential tools crafted for meditative Japanese tea ceremonies. Hand-thrown stoneware bowls with wide flat bases and hand-split golden bamboo whisks engineered for dense microfoam.",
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
