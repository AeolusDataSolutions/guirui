import { Metadata } from "next"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"
import JournalFilter from "@modules/journal/components/journal-filter"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Matcha history and brewing journal | ${brand.name}`
  const description =
    "Field notes from Fanjing Mountain: matcha history, chawan bowls, bamboo whisks, tea cultivars, brewing guides and storage tips."
  return {
    title,
    description,
    alternates: buildAlternates("/journal", countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: "/journal",
      countryCode,
    }),
  }
}

export default function JournalPage() {
  return (
    <>
      <EditorialTitleHeader
        title="Notes from the mountain"
        intro={
          <p>
            Guides and essays on Guizhou tea, Song-dynasty diancha, bamboo
            whisks, ceramic bowls, and daily brewing.
          </p>
        }
      />
      <section aria-label="Articles" className="border-b border-mist bg-paper">
        <div className="content-container py-12 small:py-20">
          <JournalFilter
            articles={JOURNAL_ARTICLES.map(({ slug, title, dek, hero, category }) => ({
              slug, title, dek, hero, category,
            }))}
          />
        </div>
      </section>

      <section aria-label="Reference guides" className="border-b border-mist bg-paper">
        <div className="content-container flex flex-wrap items-center justify-between gap-6 py-10 small:py-14">
          <div className="flex flex-col gap-2 max-w-xl">
            <h2 className="editorial-heading">Looking up a tea term or recipe?</h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              Browse plain definitions in our matcha glossary, or open step-by-step
              preparation specs for usucha, koicha, lattes, and iced bowls.
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <LocalizedClientLink href="/glossary" className="btn-secondary">
              Read the glossary
            </LocalizedClientLink>
            <LocalizedClientLink href="/brew" className="btn-ink">
              How to brew
            </LocalizedClientLink>
          </div>
        </div>
      </section>

      <section className="border-b border-mist bg-paper-deep">
        <div className="content-container py-12 small:py-16 grid small:grid-cols-12 gap-8 items-center">
          <div className="small:col-span-5 flex flex-col gap-3 max-w-[440px]">
            <h2 className="editorial-heading">
              Get new stories by email
            </h2>
            <p className="text-sm small:text-base text-ink-soft leading-relaxed">
              We send field notes as the spring harvest unfolds — no filler
              between seasons.
            </p>
          </div>
          <div className="small:col-span-7 max-w-[480px] w-full">
            <NewsletterForm source="Journal" />
          </div>
        </div>
      </section>
    </>
  )
}
