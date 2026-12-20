import { retrieveCustomer } from "@/lib/data/customer"
import { getProductByHandle } from "@/lib/data/products"
import { getRegion } from "@/lib/data/regions"
import { companyAccess } from "@/lib/util/company-status"
import {
  STORE_NAME,
  buildWholesaleOpenGraph,
  getSiteOrigin,
} from "@/lib/util/site"
import ProductTemplate from "@/modules/products/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const dynamicParams = true

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
}

async function loadProduct({ params }: Props) {
  const { countryCode, handle } = await params
  const access = companyAccess(await retrieveCustomer())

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
  const [{ countryCode, product }, origin] = await Promise.all([
    loadProduct(props),
    getSiteOrigin(),
  ])
  const title = `${product.title} | ${STORE_NAME}`
  const description = product.description || product.title

  return {
    title,
    description,
    robots: { index: false },
    openGraph: buildWholesaleOpenGraph({
      origin,
      countryCode,
      path: `/products/${encodeURIComponent(product.handle)}`,
      title,
      description,
      images: product.thumbnail ? [product.thumbnail] : undefined,
    }),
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
