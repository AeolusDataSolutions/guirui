import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES, getArticle } from "@lib/journal/articles"
import { articleJsonLd } from "@lib/journal/structured-data"
import {
  buildAlternates,
  buildOpenGraph,
  canonicalUrl,
  getCanonicalBase,
  serializeJsonLd,
} from "@lib/util/seo"
import AiImageCaption from "@modules/common/components/ai-image-caption"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ArticleBody from "@modules/journal/components/article-body"
import ArticleCard from "@modules/journal/components/article-card"

type Props = { params: Promise<{ countryCode: string; slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { countryCode, slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()

  const title = `${article.title} | ${brand.name}`
  return {
    title,
    description: article.metaDescription,
    alternates: buildAlternates(`/journal/${slug}`, countryCode),
    openGraph: buildOpenGraph({
      type: "article",
      title: article.title,
      description: article.metaDescription,
      path: `/journal/${slug}`,
      countryCode,
      publishedTime: article.publishedAt,
      modifiedTime: article.publishedAt,
      images: [{ url: article.hero.src, alt: article.hero.alt }],
    }),
  }
}

const formatDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  })

export default async function JournalArticlePage({ params }: Props) {
  const { countryCode, slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()

  const others = JOURNAL_ARTICLES.filter((a) => a.slug !== slug)
  const jsonLd = articleJsonLd(article, {
    pageUrl: canonicalUrl(`/journal/${slug}`, countryCode),
    siteUrl: getCanonicalBase(),
    brandName: brand.name,
  })

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd as Parameters<typeof serializeJsonLd>[0]) }}
      />
      <article>
        <header className="content-container flex max-w-reading flex-col gap-4 py-12 small:py-16">
          <h1 className="display text-storefront-section small:text-storefront-display">{article.title}</h1>
          <p className="text-lg leading-relaxed text-ink-soft">{article.dek}</p>
          <p className="label-eyebrow">
            <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
            {" · "}
            {article.readMinutes} min read
          </p>
        </header>
        <div className="content-container pb-12 small:pb-16">
          <div className="relative aspect-[16/9] w-full bg-paper-deep">
            <Image
              src={article.hero.src}
              alt={article.hero.alt}
              fill
              priority
              fetchPriority="high"
              sizes="(min-width: 1440px) 1280px, 100vw"
              className="object-cover"
            />
          </div>
          <AiImageCaption />
        </div>
        <div className="content-container max-w-reading pb-16 small:pb-24">
          <ArticleBody blocks={article.blocks} />
        </div>
      </article>
      <section aria-labelledby="more-heading" className="border-t border-mist">
        <div className="content-container flex flex-col gap-6 py-12 small:py-16">
          <h2 id="more-heading" className="editorial-heading">
            More from the journal
          </h2>
          <ul className="grid gap-6 small:grid-cols-2">
            {others.map((a) => (
              <li key={a.slug}>
                <ArticleCard article={a} headingLevel={3} />
              </li>
            ))}
          </ul>
          <LocalizedClientLink
            href="/journal"
            className="text-storefront-small underline underline-offset-4 hover:text-matcha"
          >
            <span aria-hidden="true">&larr; </span>Back to the journal
          </LocalizedClientLink>
        </div>
      </section>
    </>
  )
}
