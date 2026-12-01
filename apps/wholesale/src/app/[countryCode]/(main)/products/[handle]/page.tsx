import { requireCatalogAccess } from "@/lib/data/catalog-access"
import { getProductByHandle } from "@/lib/data/products"
import { getRegion } from "@/lib/data/regions"
import { STORE_NAME } from "@/lib/util/site"
import ProductTemplate from "@/modules/products/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const dynamicParams = true

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
}

async function loadProduct({ params }: Props) {
  const { countryCode, handle } = await params
  const access = await requireCatalogAccess(countryCode, `/products/${handle}`)

  const region = await getRegion(countryCode)
  if (!region) {
    notFound()
  }

  const product = await getProductByHandle(handle, region.id)
  if (!product) {
    notFound()
  }

  return { access, countryCode, product, region }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { product } = await loadProduct(props)

  return {
    title: `${product.title} | ${STORE_NAME}`,
    description: product.description || product.title,
    robots: { index: false },
  }
}

export default async function ProductPage(props: Props) {
  const { access, countryCode, product, region } = await loadProduct(props)

  return (
    <ProductTemplate
      product={product}
      region={region}
      countryCode={countryCode}
      access={access}
    />
  )
}
