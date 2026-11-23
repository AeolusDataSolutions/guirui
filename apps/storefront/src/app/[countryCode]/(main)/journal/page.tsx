import { Metadata } from "next"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES, UPCOMING } from "@lib/journal/articles"
import { canonicalUrl } from "@lib/util/seo"
import { Eyebrow } from "@modules/common/components/label"
import PageHeader from "@modules/content/components/page-header"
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
      <PageHeader
        eyebrow="Journal"
        title="Notes from the mountain"
        intro={<p>Stories about the farm, the grades and how to brew them. The first pieces are below, with more on their way.</p>}
      />
      <section aria-label="Articles" className="border-b-rule border-ink">
        <ul className="content-container grid gap-6 py-10 small:grid-cols-3">
          {JOURNAL_ARTICLES.map((article) => (
            <li key={article.slug}>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Coming soon" className="border-b-rule border-ink">
        <ul className="grid small:grid-cols-2 gap-[1.5px] bg-ink">
          {UPCOMING.map((post) => (
            <li key={post.title} className="bg-paper p-8 flex flex-col gap-3">
              <Eyebrow>Coming soon</Eyebrow>
              <h2 className="display text-3xl">{post.title}</h2>
              <p className="text-sm text-ink-soft">{post.blurb}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="content-container py-12 max-w-xl">
        <Eyebrow className="mb-3">Get new stories by email</Eyebrow>
        <NewsletterForm source="Journal" />
      </section>
    </>
  )
}
