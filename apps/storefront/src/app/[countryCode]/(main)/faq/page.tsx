import { Metadata } from "next"

import { brand } from "@lib/brand"
import { faq } from "@lib/policies"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `FAQ | ${brand.name}`,
  description: `Answers to common questions about shipping, returns, storing matcha and your account at ${brand.name}.`,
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
        eyebrow="FAQ"
        title="Frequently asked questions"
        intro={<p>The short answers. If yours is not here, write to us.</p>}
      />

      <ContentRow label="Questions" title="Shipping, returns and more">
        <div className="flex flex-col divide-y-[1.5px] divide-ink border-y-[1.5px] border-ink">
          {faq.map((item) => (
            <details key={item.question} className="group py-4">
              <summary className="cursor-pointer list-none flex items-start justify-between gap-6 font-mono text-sm uppercase tracking-label text-ink">
                <span>{item.question}</span>
                <span aria-hidden="true" className="group-open:rotate-45 transition-transform text-lg leading-none">
                  +
                </span>
              </summary>
              <p className="pt-3 text-sm leading-relaxed text-ink-soft">{item.answer}</p>
            </details>
          ))}
        </div>
      </ContentRow>
    </>
  )
}
