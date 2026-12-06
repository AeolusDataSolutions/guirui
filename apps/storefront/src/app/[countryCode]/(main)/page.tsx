import { Metadata } from "next"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { buildAlternates } from "@lib/util/seo"
import Hero from "@modules/home/components/hero"
import Lineup from "@modules/home/components/lineup"
import HomeStories from "@modules/home/components/sections/home-stories"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  return {
    title: `${brand.name} | Matcha from a UNESCO World Heritage mountain`,
    description: `${brand.position} ${brand.farming}`,
    alternates: buildAlternates("", countryCode),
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
      <div className="pt-14 pb-12 small:pt-20 small:pb-20">
        <Lineup products={products} region={region} />
        <HomeStories />
      </div>
    </>
  )
}
