import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES, getArticle } from "@lib/journal/articles"
import { extractArticleHeadings } from "@lib/journal/headings"
import {
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
} from "@lib/journal/structured-data"
import { JOURNAL_CATEGORY_LABELS } from "@lib/journal/types"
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
import ArticleDirectory from "@modules/journal/components/article-directory"

type Props = { params: Promise<{ countryCode: string; slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { countryCode, slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()

  const title = `${article.metaTitle} | ${brand.name}`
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
      modifiedTime: article.updatedAt ?? article.publishedAt,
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

  const sections = extractArticleHeadings(article.blocks)
  const related = article.relatedSlugs
    .map((s) => getArticle(s))
    .filter((a): a is NonNullable<typeof a> => Boolean(a && a.slug !== slug))
  const others =
    related.length > 0
      ? related.slice(0, 3)
      : JOURNAL_ARTICLES.filter((a) => a.slug !== slug).slice(0, 3)

  const pageUrl = canonicalUrl(`/journal/${slug}`, countryCode)
  const jsonLd = articleJsonLd(article, {
    pageUrl,
    siteUrl: getCanonicalBase(),
    brandName: brand.name,
  })
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("", countryCode) },
    { name: "Journal", url: canonicalUrl("/journal", countryCode) },
    { name: article.title, url: pageUrl },
  ])
  const faqLd = article.faq?.length ? faqJsonLd(article.faq) : null

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            jsonLd as Parameters<typeof serializeJsonLd>[0]
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbs as Parameters<typeof serializeJsonLd>[0]
          ),
        }}
      />
      {faqLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              faqLd as Parameters<typeof serializeJsonLd>[0]
            ),
          }}
        />
      ) : null}
      <article>
        <header className="content-container flex max-w-reading flex-col gap-4 py-12 small:py-16">
          <p className="label-eyebrow">
            {JOURNAL_CATEGORY_LABELS[article.category]}
          </p>
          <h1 className="display text-storefront-section small:text-storefront-display">
            {article.title}
          </h1>
          <p className="text-lg leading-relaxed text-ink-soft">{article.dek}</p>
          <p className="label-eyebrow">
            <time dateTime={article.publishedAt}>
              {formatDate(article.publishedAt)}
            </time>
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
        <div className="content-container grid gap-10 pb-16 small:grid-cols-[260px_minmax(0,1fr)] small:gap-16 small:pb-24">
          <ArticleDirectory
            currentSlug={article.slug}
            currentCategory={article.category}
            sections={sections}
            hasFaq={Boolean(article.faq?.length)}
            articles={JOURNAL_ARTICLES}
          />
          <div className="min-w-0 max-w-reading">
            <ArticleBody blocks={article.blocks} />
          </div>
        </div>
      </article>
      {article.faq && article.faq.length > 0 ? (
        <section aria-labelledby="article-faq-heading" className="border-t border-mist">
          <div className="content-container grid gap-8 py-12 small:grid-cols-[1fr_2fr] small:py-16">
            <h2 id="article-faq-heading" className="editorial-heading scroll-mt-24">
              Common questions
            </h2>
            <div className="flex flex-col divide-y divide-mist border-y border-mist max-w-2xl">
              {article.faq.map((item) => (
                <details key={item.q} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-6 py-4 text-storefront-small font-medium text-ink hover:text-matcha [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span
                      aria-hidden="true"
                      className="group-open:rotate-45 motion-safe:transition-transform text-lg leading-none"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pb-5 text-sm leading-relaxed text-ink-soft">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <section aria-labelledby="more-heading" className="border-t border-mist">
        <div className="content-container flex flex-col gap-6 py-12 small:py-16">
          <h2 id="more-heading" className="editorial-heading">
            Related reading
          </h2>
          <ul className="grid gap-6 small:grid-cols-3">
            {others.map((a) => (
              <li key={a.slug}>
                <ArticleCard article={a} headingLevel={3} />
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-6">
            <LocalizedClientLink
              href="/journal"
              className="text-storefront-small underline underline-offset-4 hover:text-matcha"
            >
              <span aria-hidden="true">&larr; </span>Back to the journal
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/glossary"
              className="text-storefront-small underline underline-offset-4 hover:text-matcha"
            >
              Browse tea glossary &rarr;
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </>
  )
}
