import { Metadata } from "next"
import { Suspense } from "react"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { productCardFields, retailHandles } from "@lib/retail-catalog"
import {
  HOME_META_DESCRIPTION,
  buildAlternates,
  buildOpenGraph,
} from "@lib/util/seo"
import FarmContours from "@modules/home/components/farm-contours"
import Hero from "@modules/home/components/hero"
import Lineup from "@modules/home/components/lineup"
import HomeStories from "@modules/home/components/sections/home-stories"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const title = `${brand.name} | Matcha from a UNESCO World Heritage mountain`
  return {
    title,
    description: HOME_META_DESCRIPTION,
    alternates: buildAlternates("", countryCode),
    openGraph: buildOpenGraph({
      title,
      description: HOME_META_DESCRIPTION,
      path: "",
      countryCode,
    }),
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  const products = listProducts({
    countryCode,
    queryParams: { handle: retailHandles, fields: productCardFields },
  })

  return (
    <>
      <Hero />
      <div className="isolate pt-14 pb-12 small:pt-20 small:pb-20">
        <Suspense fallback={<div className="min-h-[36rem]" aria-busy="true" />}>
          {products.then(({ response }) => (
            <Lineup products={response.products} region={region} />
          ))}
        </Suspense>
        <FarmContours />
        <HomeStories />
      </div>
    </>
  )
}
