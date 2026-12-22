import { brand } from "@lib/brand"
import { referencePages } from "@lib/journal/reference-pages"
import { canonicalUrl, serializeJsonLd } from "@lib/util/seo"

export default function ReferencePageSchema({
  path,
  countryCode,
}: {
  path: keyof typeof referencePages
  countryCode: string
}) {
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    ...referencePages[path],
    mainEntityOfPage: canonicalUrl(path, countryCode),
    author: { "@type": "Organization", name: brand.name },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(article) }}
    />
  )
}
