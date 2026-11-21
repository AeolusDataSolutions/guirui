import { Metadata } from "next"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { canonicalUrl } from "@lib/util/seo"
import Hero from "@modules/home/components/hero"
import Ladder from "@modules/home/components/ladder"
import BrewSteps from "@modules/home/components/sections/brew-steps"
import NewsletterBand from "@modules/home/components/sections/newsletter-band"
import OriginTeaser from "@modules/home/components/sections/origin-teaser"
import ProofAndCafes from "@modules/home/components/sections/proof-and-cafes"
import ProofStrip from "@modules/home/components/sections/proof-strip"
import StartHere from "@modules/home/components/start-here"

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
      <ProofStrip />
      <Ladder products={products} />
      <StartHere products={products} />
      <OriginTeaser />
      <BrewSteps />
      <ProofAndCafes />
      <NewsletterBand />
    </>
  )
}
