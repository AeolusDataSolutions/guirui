import { requireCatalogAccess } from "@/lib/data/catalog-access"
import { getCategoryByHandle, listCategories } from "@/lib/data/categories"
import { filterCategoriesWithProducts } from "@/lib/util/filter-categories"
import { buildWholesaleOpenGraph, getSiteOrigin } from "@/lib/util/site"
import CategoryTemplate from "@/modules/categories/templates"
import { SortOptions } from "@/modules/store/components/refinement-list/sort-products"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const dynamicParams = true

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{
    sortBy?: SortOptions
    page?: string
  }>
}

const categoryPath = (category: string[]) =>
  `/categories/${category.join("/")}`

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  await requireCatalogAccess(params.countryCode, categoryPath(params.category))

  try {
    const product_category = await getCategoryByHandle(params.category)

    const title = `${product_category.name} | Guirui Matcha Wholesale`
    const description =
      product_category.description ?? `${product_category.name} category.`
    const origin = await getSiteOrigin()

    return {
      title,
      description,
      robots: { index: false },
      openGraph: buildWholesaleOpenGraph({
        origin,
        countryCode: params.countryCode,
        path: categoryPath(params.category),
        title,
        description,
      }),
    }
  } catch (error) {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams
  await requireCatalogAccess(params.countryCode, categoryPath(params.category))

  const categories = await listCategories()

  const currentCategory = filterCategoriesWithProducts(categories).find(
    (category) => category.handle === params.category.join("/")
  )

  if (!currentCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      categories={categories}
      currentCategory={currentCategory}
      sortBy={sortBy}
      page={page}
      countryCode={params.countryCode}
    />
  )
}
