import type { ArticleFaq, JournalArticle } from "./types.ts"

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
    dateModified: article.updatedAt ?? article.publishedAt,
    author: organization,
    publisher: organization,
    mainEntityOfPage: { "@type": "WebPage", "@id": opts.pageUrl },
  }
}

/** schema.org FAQPage for article Q&A sections. */
export function faqJsonLd(
  faq: readonly ArticleFaq[]
): Record<string, unknown> | null {
  if (faq.length === 0) return null
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  }
}

/** schema.org BreadcrumbList for editorial and guide pages. */
export function breadcrumbJsonLd(
  items: readonly { name: string; url: string }[]
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
