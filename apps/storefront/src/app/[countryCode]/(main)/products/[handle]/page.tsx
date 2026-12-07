import { Metadata } from "next"
import { notFound } from "next/navigation"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { refillProduct, teaForRefill } from "@lib/retail-catalog"
import {
  buildAlternates,
  buildOpenGraph,
  buildProductMetaDescription,
} from "@lib/util/seo"
import ProductTemplate from "@modules/products/templates"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<{ v_id?: string }>
}

async function getPageProduct(countryCode: string, handle: string) {
  const parentHandle = teaForRefill(handle)
  const { response: { products } } = await listProducts({
    countryCode,
    queryParams: { handle: parentHandle ?? handle },
  })
  const product = products[0]
  return parentHandle ? refillProduct(product) : product
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await getPageProduct(params.countryCode, handle)

  if (!product) {
    notFound()
  }

  const title = `${product.title} | Guirui Matcha`
  const description = buildProductMetaDescription(product)
  const path = `/products/${encodeURIComponent(handle)}`

  return {
    title,
    description,
    alternates: buildAlternates(path, params.countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path,
      countryCode: params.countryCode,
      images: product.thumbnail ? [product.thumbnail] : undefined,
    }),
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  const searchParams = await props.searchParams

  const selectedVariantId = searchParams.v_id

  if (!region) {
    notFound()
  }

  const pricedProduct = await getPageProduct(params.countryCode, params.handle)

  if (!pricedProduct) {
    notFound()
  }

  const {
    response: { products: catalog },
  } = await listProducts({
    countryCode: params.countryCode,
    queryParams: { limit: 50 },
  })

  return (
    <ProductTemplate
      product={pricedProduct}
      region={region}
      countryCode={params.countryCode}
      selectedVariantId={selectedVariantId}
      catalog={catalog}
    />
  )
}
