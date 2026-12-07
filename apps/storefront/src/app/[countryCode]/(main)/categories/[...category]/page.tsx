import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import CategoryTemplate from "@modules/categories/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { parseOptionValueIds } from "@lib/util/product-option-filters"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<
    Record<string, string | string[] | undefined> & {
      sortBy?: SortOptions
      page?: string
      optionValueIds?: string | string[]
    }
  >
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  try {
    const productCategory = await getCategoryByHandle(params.category)

    const title = `${productCategory.name} | Guirui Matcha`
    const rawDesc = productCategory.description?.trim() ?? ""
    const description =
      rawDesc.length >= 110
        ? rawDesc
        : `Explore ${productCategory.name} from Guirui Matcha on Fanjing Mountain, Guizhou — single-origin, hand-picked and milled in small batches.`
    const path = `/categories/${params.category.map(encodeURIComponent).join("/")}`

    return {
      title,
      description,
      alternates: buildAlternates(path, params.countryCode),
      openGraph: buildOpenGraph({
        title,
        description,
        path,
        countryCode: params.countryCode,
      }),
    }
  } catch {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams
  const optionValueIds = parseOptionValueIds(searchParams)

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={sortBy}
      page={page}
      countryCode={params.countryCode}
      optionValueIds={optionValueIds}
    />
  )
}
