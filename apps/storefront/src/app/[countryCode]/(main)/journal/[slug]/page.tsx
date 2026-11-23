import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import { JOURNAL_ARTICLES, getArticle } from "@lib/journal/articles"
import { articleJsonLd } from "@lib/journal/structured-data"
import { canonicalUrl, getCanonicalBase, serializeJsonLd } from "@lib/util/seo"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ArticleBody from "@modules/journal/components/article-body"
import ArticleCard from "@modules/journal/components/article-card"

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return JOURNAL_ARTICLES.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()

  return {
    title: `${article.title} | ${brand.name}`,
    description: article.dek,
    alternates: { canonical: canonicalUrl(`/journal/${slug}`) },
    openGraph: {
      type: "article",
      title: article.title,
      description: article.dek,
      publishedTime: article.publishedAt,
      images: [{ url: article.hero.src, alt: article.hero.alt }],
    },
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
  const { slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()

  const others = JOURNAL_ARTICLES.filter((a) => a.slug !== slug)
  const jsonLd = articleJsonLd(article, {
    pageUrl: canonicalUrl(`/journal/${slug}`),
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
        <header className="content-container flex max-w-3xl flex-col gap-4 py-10 small:py-14">
          <Eyebrow>{article.eyebrow}</Eyebrow>
          <h1 className="display text-4xl small:text-6xl">{article.title}</h1>
          <p className="text-lg leading-relaxed text-ink-soft">{article.dek}</p>
          <p className="font-mono text-xs uppercase tracking-label text-ink-muted">
            <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
            {" · "}
            {article.readMinutes} min read
          </p>
        </header>
        <div className="content-container pb-10">
          <div className="relative aspect-[16/9] w-full border-rule border-ink">
            <Image
              src={article.hero.src}
              alt={article.hero.alt}
              fill
              priority
              sizes="(min-width: 1440px) 1280px, 100vw"
              className="object-cover"
            />
          </div>
        </div>
        <div className="content-container pb-14">
          <ArticleBody blocks={article.blocks} />
        </div>
      </article>
      <section aria-labelledby="more-heading" className="border-t-rule border-ink">
        <div className="content-container flex flex-col gap-6 py-10 small:py-14">
          <h2 id="more-heading" className="display text-3xl">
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
            className="font-mono text-xs uppercase tracking-label text-ink hover:underline"
          >
            <span aria-hidden="true">&larr; </span>Back to the journal
          </LocalizedClientLink>
        </div>
      </section>
    </>
  )
}
