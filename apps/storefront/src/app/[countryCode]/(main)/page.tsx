import { Metadata } from "next"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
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

  const {
    response: { products },
  } = await listProducts({
    countryCode,
    queryParams: { limit: 50 },
  })

  return (
    <>
      <Hero />
      <div className="isolate pt-14 pb-12 small:pt-20 small:pb-20">
        <Lineup products={products} region={region} />
        <FarmContours />
        <HomeStories />
      </div>
    </>
  )
}
