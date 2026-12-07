import type { GuideFaq, WholesaleGuide } from "./guides.ts"

const trimEnd = (s: string): string => s.replace(/\/+$/, "")
const trimStart = (s: string): string => s.replace(/^\/+/, "")

export function guideArticleJsonLd(
  guide: WholesaleGuide,
  opts: { pageUrl: string; siteUrl: string; brandName: string }
): Record<string, unknown> {
  const org = { "@type": "Organization", name: opts.brandName }
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.dek,
    image: [`${trimEnd(opts.siteUrl)}/${trimStart(guide.hero.src)}`],
    datePublished: guide.publishedAt,
    dateModified: guide.publishedAt,
    author: org,
    publisher: org,
    mainEntityOfPage: { "@type": "WebPage", "@id": opts.pageUrl },
  }
}

export function guideFaqJsonLd(
  faq: readonly GuideFaq[]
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

export function guideBreadcrumbJsonLd(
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
