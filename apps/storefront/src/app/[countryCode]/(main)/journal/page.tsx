import { Metadata } from "next"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES, UPCOMING } from "@lib/journal/articles"
import { canonicalUrl } from "@lib/util/seo"
import { Eyebrow } from "@modules/common/components/label"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"
import ArticleCard from "@modules/journal/components/article-card"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export const metadata: Metadata = {
  title: `Journal | ${brand.name}`,
  description:
    "Notes from Fanjing Mountain: matcha grades, brewing, Guizhou tea history and the harvest calendar.",
  alternates: { canonical: canonicalUrl("/journal") },
}

export default function JournalPage() {
  return (
    <>
      <EditorialTitleHeader
        eyebrow="Journal"
        title="Notes from the mountain"
        intro={<p>Stories about the farm, the grades and how to brew them. The first pieces are below, with more on their way.</p>}
      />
      <section aria-label="Articles" className="border-b border-mist bg-paper">
        <ul className="content-container grid gap-6 py-12 small:grid-cols-3 small:py-20">
          {JOURNAL_ARTICLES.map((article) => (
            <li key={article.slug}>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Coming soon" className="border-b border-mist bg-paper">
        <ul className="content-container grid gap-6 pb-14 small:grid-cols-2">
          {UPCOMING.map((post) => (
            <li key={post.title} className="flex flex-col gap-3 border border-mist bg-paper-light p-7 small:p-10">
              <Eyebrow>Coming soon</Eyebrow>
              <h2 className="editorial-heading text-2xl xsmall:text-3xl">{post.title}</h2>
              <p className="text-sm text-ink-soft">{post.blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-b border-mist bg-paper-deep/55">
        <div className="content-container py-14 small:py-20 grid small:grid-cols-12 gap-8 items-center">
          <div className="small:col-span-5 flex flex-col gap-3 max-w-[440px]">
            <Eyebrow>Harvest diary</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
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
