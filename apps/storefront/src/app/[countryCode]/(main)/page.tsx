import { Metadata } from "next"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { canonicalUrl } from "@lib/util/seo"
import CategoryTiles from "@modules/home/components/category-tiles"
import Hero from "@modules/home/components/hero"
import Lineup from "@modules/home/components/lineup"
import HomeStories from "@modules/home/components/sections/home-stories"

export const metadata: Metadata = {
  title: `${brand.name} | Matcha from a UNESCO World Heritage mountain`,
  description: `${brand.position} ${brand.farming}`,
  alternates: { canonical: canonicalUrl() },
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
      <div className="space-y-16 py-16 small:space-y-28 small:py-28">
        <Lineup products={products} region={region} />
        <CategoryTiles />
        <HomeStories />
      </div>
    </>
  )
}
