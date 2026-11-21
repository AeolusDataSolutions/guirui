import { Metadata } from "next"
import { notFound } from "next/navigation"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { canonicalUrl } from "@lib/util/seo"
import ProductTemplate from "@modules/products/templates"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<{ v_id?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { handle } = params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!product) {
    notFound()
  }

  return {
    title: `${product.title} | Guirui Matcha`,
    description: product.description || `${product.title} from Fanjing Mountain, Guizhou.`,
    alternates: {
      canonical: canonicalUrl(`/products/${encodeURIComponent(handle)}`),
    },
    openGraph: {
      title: `${product.title} | Guirui Matcha`,
      description: product.description || `${product.title} from Fanjing Mountain, Guizhou.`,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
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

  const pricedProduct = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle: params.handle },
  }).then(({ response }) => response.products[0])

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
