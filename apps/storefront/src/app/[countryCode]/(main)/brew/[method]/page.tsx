import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import {
  PREP_METHOD_ORDER,
  PREP_METHODS,
  isPrepMethodId,
  methodPath,
} from "@lib/preparation"
import { ingredientsFor, recipeJsonLd } from "@lib/preparation/structured-data"
import { canonicalUrl, getCanonicalBase, serializeJsonLd } from "@lib/util/seo"
import GradesForMethod from "@modules/brew/components/grades-for-method"
import MethodCard from "@modules/brew/components/method-card"
import { TEMPERATURE_LABELS } from "@modules/brew/components/method-card/labels"
import PrepSteps from "@modules/brew/components/prep-steps"
import PrepToolsRow from "@modules/brew/components/prep-tools-row"
import QaList from "@modules/brew/components/qa-list"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type Props = { params: Promise<{ countryCode: string; method: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return PREP_METHOD_ORDER.map((method) => ({ method }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { method: id } = await params
  if (!isPrepMethodId(id)) notFound()
  const method = PREP_METHODS[id]

  return {
    title: `How to make ${method.name} | ${brand.name}`,
    description: method.summary,
    alternates: { canonical: canonicalUrl(methodPath(id)) },
    openGraph: {
      images: [{ url: method.illustration.src, alt: method.illustration.alt }],
    },
  }
}

const SECTION = "border-b-rule border-ink"
const INNER = "content-container flex flex-col gap-8 py-10 small:py-14"
const pad = (n: number) => String(n).padStart(2, "0")

export default async function BrewMethodPage({ params }: Props) {
  const { countryCode, method: id } = await params
  if (!isPrepMethodId(id)) notFound()

  const method = PREP_METHODS[id]
  const related = method.related.map((r) => PREP_METHODS[r])
  const jsonLd = recipeJsonLd(method, {
    pageUrl: canonicalUrl(methodPath(id)),
    siteUrl: getCanonicalBase(),
    brandName: brand.name,
  })

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(jsonLd as Parameters<typeof serializeJsonLd>[0]),
        }}
      />

      <section className={SECTION}>
        <div className="content-container grid gap-8 py-10 small:grid-cols-2 small:gap-12 small:py-14">
          <div className="relative aspect-[4/5] w-full self-start border-rule border-ink">
            <Image
              src={method.illustration.src}
              alt={method.illustration.alt}
              fill
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-5">
            <LocalizedClientLink
              href="/brew"
              className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
            >
              How to brew
            </LocalizedClientLink>
            <div className="flex flex-col gap-2">
              <Eyebrow>{TEMPERATURE_LABELS[method.temperature]}</Eyebrow>
              <h1 className="display text-4xl small:text-6xl">{method.name}</h1>
              <p className="font-mono text-xs uppercase tracking-label text-ink-muted">
                {method.gloss}
              </p>
            </div>
            <p className="leading-relaxed text-ink-soft">{method.summary}</p>
            <p className="leading-relaxed text-ink-soft">{method.whenToDrink}</p>
            <div className="flex flex-col gap-2 border-t-rule border-ink pt-4">
              <Eyebrow>You will need</Eyebrow>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs uppercase tracking-label text-ink">
                {ingredientsFor(method).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="steps-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="steps-heading" className="display text-4xl">
            Step by step
          </h2>
          <PrepSteps steps={method.steps} variant="illustrated" idPrefix="step-" />
        </div>
      </section>

      {method.tips.length > 0 && (
        <section aria-labelledby="tips-heading" className={SECTION}>
          <div className={INNER}>
            <h2 id="tips-heading" className="display text-4xl">
              Tips
            </h2>
            <ol className="flex max-w-2xl flex-col gap-3">
              {method.tips.map((tip, i) => (
                <li key={tip} className="flex gap-3">
                  <span className="font-mono text-xs text-ink-muted tabular-nums">
                    {pad(i + 1)}
                  </span>
                  <span className="text-sm leading-relaxed text-ink-soft">{tip}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section aria-labelledby="trouble-heading" className={SECTION}>
        <div className="content-container grid gap-8 py-10 small:grid-cols-[1fr_2fr] small:py-14">
          <div className="flex flex-col gap-2">
            <Eyebrow>Troubleshooting</Eyebrow>
            <h2 id="trouble-heading" className="display text-4xl">
              If it goes wrong
            </h2>
          </div>
          <QaList items={method.troubleshooting} />
        </div>
      </section>

      <section aria-labelledby="tools-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="tools-heading" className="display text-4xl">
            Tools
          </h2>
          <div>
            <PrepToolsRow />
            <LocalizedClientLink
              href="/brew/tools"
              className="mt-4 inline-block font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
            >
              About the tools →
            </LocalizedClientLink>
          </div>
        </div>
      </section>

      <GradesForMethod method={method} countryCode={countryCode} />

      {method.faq.length > 0 && (
        <section aria-labelledby="faq-heading" className={SECTION}>
          <div className="content-container grid gap-8 py-10 small:grid-cols-[1fr_2fr] small:py-14">
            <div className="flex flex-col gap-2">
              <Eyebrow>FAQ</Eyebrow>
              <h2 id="faq-heading" className="display text-4xl">
                Questions
              </h2>
            </div>
            <QaList items={method.faq} />
          </div>
        </section>
      )}

      <section aria-labelledby="more-heading">
        <div className={INNER}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="more-heading" className="display text-4xl">
              More ways to prepare
            </h2>
            <LocalizedClientLink
              href="/brew"
              className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
            >
              All methods →
            </LocalizedClientLink>
          </div>
          <div className="grid grid-cols-1 gap-6 small:grid-cols-2">
            {related.map((m) => (
              <MethodCard key={m.id} method={m} />
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
