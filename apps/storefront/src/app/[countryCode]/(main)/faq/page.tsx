import { Metadata } from "next"

import { brand } from "@lib/brand"
import { faq } from "@lib/policies"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import { EmailOffText } from "@modules/common/components/email-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Matcha and ordering FAQs | ${brand.name}`
  const description = `Answers to common questions about US and Canada shipping, returns, storing matcha, and managing your ${brand.name} account.`
  return {
    title,
    description,
    alternates: buildAlternates("/faq", countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: "/faq",
      countryCode,
    }),
  }
}

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  }

  return (
    <>
      <script
        type="application/ld+json"
        // JSON.stringify output is safe here; "<" is escaped to avoid closing the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <PageHeader
        title="Frequently asked questions"
        intro={<p>The short answers. If yours is not here, write to us.</p>}
      />

      <ContentRow title="Shipping, returns and more">
        <div className="flex flex-col divide-y divide-mist border-y border-mist">
          {faq.map((item) => (
            <details key={item.question} className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-6 py-4 text-storefront-small font-medium text-ink hover:text-matcha">
                <span>{item.question}</span>
                <span aria-hidden="true" className="group-open:rotate-45 motion-safe:transition-transform text-lg leading-none">
                  +
                </span>
              </summary>
              <p className="pb-5 text-storefront-small text-ink-soft">
                <EmailOffText text={item.answer} />
              </p>
            </details>
          ))}
        </div>
      </ContentRow>
    </>
  )
}
