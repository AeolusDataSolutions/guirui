import SkeletonProductGrid from "@/modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@/modules/store/components/refinement-list"
import { SortOptions } from "@/modules/store/components/refinement-list/sort-products"
import { useTranslations } from "next-intl"
import PaginatedProducts from "@/modules/store/templates/paginated-products"
import { HttpTypes } from "@medusajs/types"
import { Suspense } from "react"

const StoreTemplate = ({
  sortBy,
  page,
  countryCode,
  categories,
}: {
  sortBy?: SortOptions
  page?: string
  countryCode: string
  categories?: HttpTypes.StoreProductCategory[]
}) => {
  const t = useTranslations("Store")
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  return (
    <div className="bg-paper">
      <div
        className="content-container flex flex-col gap-8 py-10 small:gap-10 small:py-16"
        data-testid="category-container"
      >
        <div className="max-w-reading space-y-2">
          <h1 className="display">{t("title")}</h1>
          <p className="text-ink-muted">{t("description")}</p>
        </div>
        <div className="flex flex-col gap-6 medium:flex-row medium:items-start medium:gap-8">
          <RefinementList sortBy={sort} categories={categories} />
          <div className="w-full min-w-0">
            <Suspense fallback={<SkeletonProductGrid />}>
              <PaginatedProducts
                sortBy={sort}
                page={pageNumber}
                countryCode={countryCode}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  )
}

export default StoreTemplate
