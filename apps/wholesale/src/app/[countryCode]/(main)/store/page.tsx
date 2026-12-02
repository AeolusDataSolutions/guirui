import { requireCatalogAccess } from "@/lib/data/catalog-access"
import { listCategories } from "@/lib/data/categories"
import { getRegion } from "@/lib/data/regions"
import type { SortOptions } from "@/modules/store/components/refinement-list/sort-products"
import StoreTemplate from "@/modules/store/templates"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("Store")
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false },
  }
}

export default async function StorePage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ sortBy?: string; page?: string }>
}) {
  const [{ countryCode }, { sortBy, page }] = await Promise.all([
    params,
    searchParams,
  ])
  await requireCatalogAccess(countryCode, "/store")

  const [region, categories] = await Promise.all([
    getRegion(countryCode),
    listCategories(),
  ])

  if (!region) {
    notFound()
  }

  const sort: SortOptions =
    sortBy === "price_asc" || sortBy === "price_desc" ? sortBy : "created_at"

  return (
    <StoreTemplate
      countryCode={countryCode}
      categories={categories}
      sortBy={sort}
      page={page}
    />
  )
}
