import { requireCatalogAccess } from "@/lib/data/catalog-access"
import { getCollectionByHandle } from "@/lib/data/collections"
import { buildWholesaleOpenGraph, getSiteOrigin } from "@/lib/util/site"
import CollectionTemplate from "@/modules/collections/templates"
import { SortOptions } from "@/modules/store/components/refinement-list/sort-products"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const dynamicParams = true

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<{
    page?: string
    sortBy?: SortOptions
  }>
}

export const PRODUCT_LIMIT = 12

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  await requireCatalogAccess(
    params.countryCode,
    `/collections/${params.handle}`
  )
  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  const title = `${collection.title} | Guirui Matcha Wholesale`
  const description = `${collection.title} collection`
  const origin = await getSiteOrigin()

  const metadata: Metadata = {
    title,
    description,
    robots: { index: false },
    openGraph: buildWholesaleOpenGraph({
      origin,
      countryCode: params.countryCode,
      path: `/collections/${encodeURIComponent(params.handle)}`,
      title,
      description,
    }),
  }

  return metadata
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams
  await requireCatalogAccess(
    params.countryCode,
    `/collections/${params.handle}`
  )

  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  return (
    <CollectionTemplate
      collection={collection}
      page={page}
      sortBy={sortBy}
      countryCode={params.countryCode}
    />
  )
}
