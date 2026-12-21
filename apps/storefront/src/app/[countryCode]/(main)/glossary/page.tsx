import { Metadata } from "next"

import { brand } from "@lib/brand"
import { GLOSSARY_TERMS } from "@lib/journal/glossary"
import { breadcrumbJsonLd } from "@lib/journal/structured-data"
import {
  buildAlternates,
  buildOpenGraph,
  canonicalUrl,
  serializeJsonLd,
} from "@lib/util/seo"
import ReferencePageSchema from "@modules/editorial/reference-page-schema"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader from "@modules/content/components/page-header"

const GLOSSARY_DESCRIPTION =
  "A plain-language glossary of matcha, green tea, cultivars, Song-dynasty diancha, chawan bowls, chasen whisks, and brewing terms."

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Matcha & Tea Glossary | ${brand.name}`
  return {
    title,
    description: GLOSSARY_DESCRIPTION,
    alternates: buildAlternates("/glossary", countryCode),
    openGraph: buildOpenGraph({
      title,
      description: GLOSSARY_DESCRIPTION,
      path: "/glossary",
      countryCode,
    }),
  }
}

export default async function GlossaryPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  const pageUrl = canonicalUrl("/glossary", countryCode)

  const termSetLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: `${brand.name} Matcha & Tea Glossary`,
    description: GLOSSARY_DESCRIPTION,
    url: pageUrl,
    hasDefinedTerm: GLOSSARY_TERMS.map((item) => ({
      "@type": "DefinedTerm",
      "@id": `${pageUrl}#${item.id}`,
      name: item.term,
      description: item.definition,
      inDefinedTermSet: pageUrl,
    })),
  }

  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("", countryCode) },
    { name: "Glossary", url: pageUrl },
  ])

  const letters = Array.from(
    new Set(GLOSSARY_TERMS.map((item) => item.term.charAt(0).toUpperCase()))
  )

  return (
    <>
      <ReferencePageSchema path="/glossary" countryCode={countryCode} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(termSetLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbs as Parameters<typeof serializeJsonLd>[0]
          ),
        }}
      />
      <PageHeader
        title="Matcha & tea glossary"
        intro={
          <p>
            Plain explanations of the terms behind matcha farming, Song-dynasty
            diancha, bamboo whisks, ceramic tea bowls, and brewing.
          </p>
        }
      />

      <section className="border-b border-mist bg-paper">
        <div className="content-container flex flex-wrap gap-3 py-5 text-storefront-small">
          <span className="label-eyebrow self-center pr-2">Jump to</span>
          {letters.map((letter) => {
            const first = GLOSSARY_TERMS.find(
              (t) => t.term.charAt(0).toUpperCase() === letter
            )
            return first ? (
              <a
                key={letter}
                href={`#${first.id}`}
                className="inline-flex min-h-9 min-w-9 items-center justify-center border border-mist px-2 text-ink hover:bg-paper-deep"
              >
                {letter}
              </a>
            ) : null
          })}
        </div>
      </section>

      <section aria-label="Glossary terms" className="border-b border-mist bg-paper">
        <dl className="content-container divide-y divide-mist">
          {GLOSSARY_TERMS.map((entry) => (
            <div
              key={entry.id}
              id={entry.id}
              className="grid scroll-mt-24 gap-3 py-8 small:grid-cols-[1fr_2fr] small:gap-16 small:scroll-mt-32"
            >
              <dt className="flex flex-col gap-1">
                <span className="font-serif text-storefront-card-lg text-ink">
                  {entry.term}
                </span>
                {entry.reading ? (
                  <span className="text-storefront-small text-ink-muted">
                    {entry.reading}
                  </span>
                ) : null}
                <span className="label-eyebrow pt-1">{entry.category}</span>
              </dt>
              <dd className="flex max-w-prose flex-col gap-3 text-ink-soft">
                <p className="leading-relaxed">{entry.definition}</p>
                {entry.relatedHref && entry.relatedLabel ? (
                  <p>
                    <LocalizedClientLink
                      href={entry.relatedHref}
                      className="text-storefront-small text-ink underline underline-offset-4 hover:text-matcha"
                    >
                      Read more: {entry.relatedLabel} &rarr;
                    </LocalizedClientLink>
                  </p>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="content-container flex flex-wrap items-center gap-6 py-12 small:py-16">
        <LocalizedClientLink href="/journal" className="btn-ink">
          Browse the journal
        </LocalizedClientLink>
        <LocalizedClientLink
          href="/brew"
          className="text-storefront-small underline underline-offset-4 hover:text-matcha"
        >
          How to brew matcha &rarr;
        </LocalizedClientLink>
      </section>
    </>
  )
}
