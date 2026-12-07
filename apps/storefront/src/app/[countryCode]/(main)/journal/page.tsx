import { Metadata } from "next"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES, UPCOMING } from "@lib/journal/articles"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import AiImageCaption from "@modules/common/components/ai-image-caption"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"
import ArticleCard from "@modules/journal/components/article-card"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Journal | ${brand.name}`
  const description =
    "Field notes from Fanjing Mountain: matcha, roasted hojicha, brewing guides, Song-dynasty tea history and our harvest calendar."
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
        intro={<p>Stories about the farm, the teas and how to brew them.</p>}
      />
      <section aria-label="Articles" className="border-b border-mist bg-paper">
        <div className="content-container py-12 small:py-24">
          <ul className="grid gap-6 small:grid-cols-3">
            {JOURNAL_ARTICLES.map((article, index) => (
              <li key={article.slug}>
                <ArticleCard article={article} priority={index === 0} />
              </li>
            ))}
          </ul>
          <AiImageCaption className="mt-4" />
        </div>
      </section>
      <section aria-label="Coming soon" className="border-b border-mist bg-paper">
        <div className="content-container flex flex-col gap-6 py-12 small:py-16">
          <h2 className="editorial-heading">Coming soon</h2>
          <ul className="grid gap-6 small:grid-cols-2">
            {UPCOMING.map((post) => (
              <li key={post.title} className="flex flex-col gap-3 border-t border-mist pt-6">
                <h3 className="editorial-heading text-storefront-mobile-heading">{post.title}</h3>
                <p className="text-sm text-ink-soft">{post.blurb}</p>
              </li>
            ))}
          </ul>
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
