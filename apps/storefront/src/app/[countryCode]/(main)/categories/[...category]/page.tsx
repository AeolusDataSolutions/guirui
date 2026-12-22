import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import CategoryTemplate from "@modules/categories/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { parseOptionValueIds } from "@lib/util/product-option-filters"

const categoryCopy: Record<string, { title: string; description: string }> = {
  matcha: {
    title: "Single-origin ceremonial matcha",
    description: "Explore ceremonial matcha from Fanjing Mountain in Guizhou. Choose a 30 g tin or refill for whisked tea, iced matcha and lattes.",
  },
  hojicha: {
    title: "Light-roast hojicha powder",
    description: "Shop light-roast hojicha from Guizhou in a 30 g tin or refill. Whisk this roasted green tea powder with water or milk for a warm or iced latte.",
  },
  teaware: {
    title: "Matcha teaware and utensils",
    description: "Explore the tools for a bowl of matcha, from sifting the powder to whisking a fine foam. Find the four-piece Ritual Preparation Set.",
  },
  sets: {
    title: "Matcha preparation sets",
    description: "Start a matcha routine or choose a gift with the Ritual Preparation Set. See which four tea tools are included and how they work together.",
  },
}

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

    const copy = categoryCopy[productCategory.handle]
    const title = `${copy?.title ?? productCategory.name} | Guirui Matcha`
    const rawDesc = productCategory.description?.trim() ?? ""
    const description =
      rawDesc.length >= 110
        ? rawDesc
        : copy?.description ?? `Browse ${productCategory.name} from Guirui Matcha. Explore the collection and find product details, preparation tips and ordering information.`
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
