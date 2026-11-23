import { Metadata } from "next"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getProductPrice } from "@lib/util/get-product-price"
import { getGradeMeta, sortByGrade } from "@lib/util/grade"
import { canonicalUrl } from "@lib/util/seo"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import MatchaQuiz, { QuizGrade } from "@modules/content/components/matcha-quiz"

export const metadata: Metadata = {
  title: `Find your matcha | ${brand.name}`,
  description:
    "Three questions to find your grade on the Guirui ladder, from 01 Mist for lattes to 05 Summit for koicha.",
  alternates: { canonical: canonicalUrl("/find-your-matcha") },
}

export default async function FindYourMatchaPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const {
    response: { products },
  } = await listProducts({ countryCode, queryParams: { limit: 50 } })

  const grades: QuizGrade[] = sortByGrade(products.filter((p) => getGradeMeta(p))).map(
    (p) => {
      const meta = getGradeMeta(p)!
      return {
        level: meta.level,
        name: meta.name,
        handle: p.handle,
        subtitle: p.subtitle ?? "",
        description: p.description ?? "",
        use: meta.use,
        kind: meta.kind,
        price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
      }
    }
  )

  return (
    <div className="content-container py-12 small:py-16 grid small:grid-cols-[1fr_1.4fr] gap-10 small:gap-16">
      <div className="flex flex-col gap-4">
        <Eyebrow>Find your matcha</Eyebrow>
        <DisplayHeading as="h1" className="text-6xl small:text-7xl">
          Which step of the mountain is yours?
        </DisplayHeading>
        <p className="text-ink-soft leading-relaxed">
          Our five grades climb Fanjing Mountain from 01 Mist, a bright latte
          grade, to 05 Summit, our smallest reserve pick. 06 Ember is a roasted,
          low-caffeine hojicha. Answer three questions and we will point you to
          the one that fits.
        </p>
      </div>
      <MatchaQuiz grades={grades} />
    </div>
  )
}
