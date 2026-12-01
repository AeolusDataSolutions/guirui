import { filterCategoriesWithProducts } from "@/lib/util/filter-categories"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import SquareMinus from "@/modules/common/icons/square-minus"
import SquarePlus from "@/modules/common/icons/square-plus"
import type { HttpTypes } from "@medusajs/types"
import { useTranslations } from "next-intl"
import { usePathname, useSearchParams } from "next/navigation"
import { useState } from "react"

type Category = HttpTypes.StoreProductCategory

function getCategoriesToExpand(categories: Category[], category?: Category) {
  const expanded = new Set<string>()
  let current = category
  while (current && !expanded.has(current.id)) {
    expanded.add(current.id)
    const parentId = current.parent_category_id
    current = categories.find((item) => item.id === parentId)
  }
  return [...expanded]
}

const CategoryList = ({
  categories,
  currentCategory,
}: {
  categories: Category[]
  currentCategory?: Category
}) => {
  const t = useTranslations()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [expandedCategories, setExpandedCategories] = useState(() =>
    getCategoriesToExpand(categories, currentCategory)
  )
  const [previousCategory, setPreviousCategory] = useState(currentCategory?.id)
  if (previousCategory !== currentCategory?.id) {
    setPreviousCategory(currentCategory?.id)
    setExpandedCategories([
      ...new Set([
        ...expandedCategories,
        ...getCategoriesToExpand(categories, currentCategory),
      ]),
    ])
  }

  const visibleCategories = filterCategoriesWithProducts(categories)
  if (!visibleCategories.length) return null

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    )
  }

  const renderCategory = (category: Category) => {
    const children = visibleCategories.filter(
      (child) => child.parent_category_id === category.id
    )
    const isExpanded = expandedCategories.includes(category.id)
    const isCurrent = pathname.split("/").slice(2).join("/") ===
      `categories/${category.handle}`
    const count = category.products?.length ?? 0

    return (
      <li key={category.id}>
        <div className="flex min-h-9 items-center gap-2">
          {children.length > 0 && (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={category.name}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center hover:bg-paper-deep"
              onClick={() => toggleCategory(category.id)}
            >
              {isExpanded ? <SquareMinus aria-hidden="true" /> : <SquarePlus aria-hidden="true" />}
            </button>
          )}
          <LocalizedClientLink
            href={`/categories/${category.handle}${
              searchParams.size ? `?${searchParams.toString()}` : ""
            }`}
            aria-current={isCurrent ? "page" : undefined}
            className="underline-offset-4 hover:text-matcha hover:underline aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:underline"
          >
            {category.name}{count > 0 && ` (${count})`}
          </LocalizedClientLink>
        </div>
        {children.length > 0 && isExpanded && (
          <ul className="pl-4">{children.map(renderCategory)}</ul>
        )}
      </li>
    )
  }

  return (
    <nav aria-label={t("Layout.categories")} className="border-t border-mist pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-storefront-small font-medium">{t("Layout.categories")}</p>
        {pathname.includes("/categories") && (
          <LocalizedClientLink
            href="/store"
            className="text-xs text-ink-muted underline underline-offset-4 hover:text-matcha"
          >
            {t("Store.clear")}
          </LocalizedClientLink>
        )}
      </div>
      <ul className="mt-1 text-storefront-small text-ink-muted">
        {visibleCategories.filter((category) => !category.parent_category_id).map(renderCategory)}
      </ul>
    </nav>
  )
}

export default CategoryList
