import { Metadata } from "next"

import { brand } from "@lib/brand"
import { listProducts } from "@lib/data/products"
import { getEditorialProductImage } from "@lib/editorial-images"
import { getProductPrice } from "@lib/util/get-product-price"
import { getGradeMeta, gradeCode, sortByGrade } from "@lib/util/grade"
import { canonicalUrl } from "@lib/util/seo"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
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

  const grades: QuizGrade[] = sortByGrade(
    products.filter((p) => getGradeMeta(p))
  ).map((p) => {
    const meta = getGradeMeta(p)!
    return {
      level: meta.level,
      name: meta.name,
      handle: p.handle,
      subtitle: p.subtitle ?? "",
      description: p.description ?? "",
      tastingNotes: meta.tastingNotes,
      use: meta.use,
      kind: meta.kind,
      image: getEditorialProductImage(p.handle) ?? p.thumbnail ?? undefined,
      price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
    }
  })

  return (
    <section className="border-b border-mist bg-paper">
      <div className="content-container py-12 small:py-20 grid small:grid-cols-12 gap-10 small:gap-12 items-start">
        <div className="small:col-span-5 flex flex-col gap-5 max-w-[460px]">
          <Eyebrow>Find your matcha</Eyebrow>
          <h1 className="editorial-heading text-4xl xsmall:text-5xl small:text-[3.25rem] leading-[1.06]">
            Which step of the mountain is yours?
          </h1>
          <p className="text-base text-ink-soft leading-relaxed">
            Our five grades climb Fanjing Mountain from 01 Mist, a bright latte
            grade, to 05 Summit, our smallest reserve pick. 06 Ember is a
            roasted, low-caffeine hojicha. Answer three questions and we will
            point you to the one that fits.
          </p>

          {grades.length > 0 && (
            <div className="mt-2 border-t border-mist pt-5 flex flex-col gap-3">
              <Eyebrow>The ladder at a glance</Eyebrow>
              <ol className="divide-y divide-mist border-y border-mist">
                {grades.map((g) => (
                  <li key={g.handle}>
                    <LocalizedClientLink
                      href={`/products/${g.handle}`}
                      className="group py-2.5 flex items-baseline justify-between gap-4 text-sm transition-colors hover:text-matcha"
                    >
                      <span className="flex items-baseline gap-2.5 min-w-0">
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {gradeCode(g.level)}
                        </span>
                        <span className="font-serif text-base text-ink group-hover:text-matcha">
                          {g.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted truncate">
                        {g.subtitle}
                      </span>
                    </LocalizedClientLink>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="small:col-span-7 w-full">
          <MatchaQuiz grades={grades} />
        </div>
      </div>
    </section>
  )
}
