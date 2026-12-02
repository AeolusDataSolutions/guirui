import { notFound } from "next/navigation"
import { Suspense } from "react"

import { OptionValueIds } from "@lib/util/product-option-filters"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"

export default function CategoryTemplate({
  category,
  sortBy,
  page,
  countryCode,
  optionValueIds,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions
  page?: string
  countryCode: string
  optionValueIds?: OptionValueIds
}) {
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  if (!category || !countryCode) notFound()

  const parents = [] as HttpTypes.StoreProductCategory[]

  const getParents = (cat: HttpTypes.StoreProductCategory) => {
    if (cat.parent_category) {
      parents.push(cat.parent_category)
      getParents(cat.parent_category)
    }
  }

  getParents(category)
  const orderedParents = [...parents].reverse()

  return (
    <div className="bg-paper" data-testid="category-container">
      <div className="content-container py-12 small:py-16">
        <header className="mb-10 pb-8 border-b border-mist flex flex-col gap-3">
          {orderedParents.length > 0 ? (
            <nav
              aria-label="Category hierarchy"
              className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted"
            >
              <LocalizedClientLink
                href="/#lineup"
                className="hover:text-ink transition-colors"
              >
                Shop
              </LocalizedClientLink>
              {orderedParents.map((parent) => (
                <span key={parent.id} className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="text-mist-strong">
                    /
                  </span>
                  <LocalizedClientLink
                    className="hover:text-ink transition-colors"
                    href={`/categories/${parent.handle}`}
                    data-testid="sort-by-link"
                  >
                    {parent.name}
                  </LocalizedClientLink>
                </span>
              ))}
            </nav>
          ) : (
            <Eyebrow>Category</Eyebrow>
          )}

          <div className="flex flex-col small:flex-row small:items-end justify-between gap-6">
            <div className="flex flex-col gap-3 max-w-2xl">
              <h1
                className="editorial-heading text-4xl xsmall:text-5xl small:text-6xl"
                data-testid="category-page-title"
              >
                {category.name}
              </h1>
              {category.description && (
                <p className="text-sm small:text-base text-ink-soft leading-relaxed">
                  {category.description}
                </p>
              )}
            </div>

            <LocalizedClientLink
              href="/#lineup"
              className="font-mono text-xs uppercase tracking-[0.14em] text-ink-soft hover:text-matcha-dark border-b border-mist-strong hover:border-matcha-dark pb-1 transition-colors self-start small:self-end shrink-0"
            >
              All products →
            </LocalizedClientLink>
          </div>

          {category.category_children &&
            category.category_children.length > 0 && (
              <ul className="pt-2 flex flex-wrap gap-2">
                {category.category_children.map((c) => (
                  <li key={c.id}>
                    <LocalizedClientLink
                      href={`/categories/${c.handle}`}
                      className="inline-flex items-center border border-mist-strong bg-paper-light px-3 py-1.5 font-mono text-xs uppercase tracking-[0.12em] text-ink-soft hover:border-ink hover:text-ink transition-colors"
                    >
                      {c.name}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            )}
        </header>

        <div className="flex flex-col small:flex-row small:items-start gap-8 small:gap-12">
          <RefinementList
            sortBy={sort}
            data-testid="sort-by-container"
            hideOptionsPicker
          />
          <div className="w-full min-w-0">
            <Suspense
              fallback={
                <SkeletonProductGrid
                  numberOfProducts={category.products?.length ?? 8}
                />
              }
            >
              <PaginatedProducts
                sortBy={sort}
                page={pageNumber}
                categoryId={category.id}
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
