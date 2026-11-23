import type { JournalArticle } from "./articles.ts"

const trimEnd = (s: string): string => s.replace(/\/+$/, "")
const trimStart = (s: string): string => s.replace(/^\/+/, "")

/** schema.org Article for a journal page. */
export function articleJsonLd(
  article: JournalArticle,
  opts: { pageUrl: string; siteUrl: string; brandName: string }
): Record<string, unknown> {
  const organization = { "@type": "Organization", name: opts.brandName }
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.dek,
    image: [`${trimEnd(opts.siteUrl)}/${trimStart(article.hero.src)}`],
    datePublished: article.publishedAt,
    dateModified: article.publishedAt,
    author: organization,
    publisher: organization,
    mainEntityOfPage: { "@type": "WebPage", "@id": opts.pageUrl },
  }
}
