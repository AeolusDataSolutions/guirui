import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { brand } from "@lib/brand"
import {
  PREP_METHODS,
  isPrepMethodId,
  methodPath,
} from "@lib/preparation"
import { breadcrumbJsonLd } from "@lib/journal/structured-data"
import {
  BREW_PUBLISHED_AT,
  brewArticleJsonLd,
  ingredientsFor,
  recipeJsonLd,
} from "@lib/preparation/structured-data"
import {
  buildAlternates,
  buildOpenGraph,
  canonicalUrl,
  getCanonicalBase,
  serializeJsonLd,
} from "@lib/util/seo"
import TeasForMethod from "@modules/brew/components/teas-for-method"
import MethodCard from "@modules/brew/components/method-card"
import AiImageCaption from "@modules/common/components/ai-image-caption"
import PrepSteps from "@modules/brew/components/prep-steps"
import PrepToolsRow from "@modules/brew/components/prep-tools-row"
import QaList from "@modules/brew/components/qa-list"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type Props = { params: Promise<{ countryCode: string; method: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { countryCode, method: id } = await params
  if (!isPrepMethodId(id)) notFound()
  const method = PREP_METHODS[id]

  const style = id === "koicha" ? " (thick matcha)" : id === "usucha" ? " (thin matcha)" : ""
  const title = `How to make ${method.name}${style} | ${brand.name}`

  return {
    title,
    description: method.metaDescription,
    alternates: buildAlternates(methodPath(id), countryCode),
    openGraph: buildOpenGraph({
      type: "article",
      title,
      description: method.metaDescription,
      path: methodPath(id),
      countryCode,
      publishedTime: method.publishedAt ?? BREW_PUBLISHED_AT,
      modifiedTime: method.updatedAt,
      images: [{ url: method.illustration.src, alt: method.illustration.alt }],
    }),
  }
}

const SECTION = "border-b border-mist"
const INNER = "content-container flex flex-col gap-8 py-12 small:py-16"
const pad = (n: number) => String(n).padStart(2, "0")

export default async function BrewMethodPage({ params }: Props) {
  const { countryCode, method: id } = await params
  if (!isPrepMethodId(id)) notFound()

  const method = PREP_METHODS[id]
  const related = method.related.map((r) => PREP_METHODS[r])
  const pageUrl = canonicalUrl(methodPath(id), countryCode)
  const siteUrl = getCanonicalBase()
  const jsonLd = recipeJsonLd(method, {
    pageUrl,
    siteUrl,
    brandName: brand.name,
  })
  const articleLd = brewArticleJsonLd({
    headline: `How to make ${method.name}`,
    description: method.metaDescription,
    imageSrc: method.illustration.src,
    pageUrl,
    siteUrl,
    brandName: brand.name,
    dateModified: method.updatedAt,
    datePublished: method.publishedAt ?? BREW_PUBLISHED_AT,
  })
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: canonicalUrl("", countryCode) },
    { name: "How to brew", url: canonicalUrl("/brew", countryCode) },
    { name: method.name, url: pageUrl },
  ])

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(jsonLd as Parameters<typeof serializeJsonLd>[0]),
        }}
      />
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            articleLd as Parameters<typeof serializeJsonLd>[0]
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

      <section className={SECTION}>
        <div className="content-container grid gap-8 py-12 small:grid-cols-2 small:gap-6 small:py-16">
          <div className="self-start">
            <div className="relative aspect-[4/5] w-full bg-paper-deep">
              <Image
                src={method.illustration.src}
                alt={method.illustration.alt}
                fill
                priority
                fetchPriority="high"
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <AiImageCaption />
          </div>
          <div className="flex flex-col gap-5">
            <LocalizedClientLink
              href="/brew"
              className="text-ink underline underline-offset-4 hover:text-matcha-dark text-storefront-small"
            >
              How to brew
            </LocalizedClientLink>
            <div className="flex flex-col gap-2">
              <h1 className="display text-storefront-section small:text-storefront-display">{method.name}</h1>
              <p className="label-eyebrow">
                {method.gloss}
              </p>
            </div>
            <p className="leading-relaxed text-ink-soft">{method.summary}</p>
              {(id === "koicha" || id === "usucha") && (
                <LocalizedClientLink
                  href="/journal/koicha-vs-usucha"
                  className="text-ink underline underline-offset-4 hover:text-matcha-dark"
                >
                  Compare koicha and usucha →
                </LocalizedClientLink>
              )}
            <p className="leading-relaxed text-ink-soft">{method.whenToDrink}</p>
            <div className="flex flex-col gap-2 border-t border-mist pt-4">
              <h2 className="font-serif text-storefront-card text-ink">You will need</h2>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-ink text-storefront-small">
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
          <h2 id="steps-heading" className="editorial-heading">
            Step by step
          </h2>
          <PrepSteps steps={method.steps} variant="illustrated" idPrefix="step-" />
        </div>
      </section>

      {method.tips.length > 0 && (
        <section aria-labelledby="tips-heading" className={SECTION}>
          <div className={INNER}>
            <h2 id="tips-heading" className="editorial-heading">
              Tips
            </h2>
            <ol className="flex max-w-2xl flex-col gap-3">
              {method.tips.map((tip, i) => (
                <li key={tip} className="flex gap-3">
                  <span className="tabular-nums label-eyebrow">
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
        <div className="content-container grid gap-8 py-12 small:grid-cols-[1fr_2fr] small:py-16">
          <div className="flex flex-col gap-2">
            <h2 id="trouble-heading" className="editorial-heading">
              If it goes wrong
            </h2>
          </div>
          <QaList items={method.troubleshooting} />
        </div>
      </section>

      <section aria-labelledby="tools-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="tools-heading" className="editorial-heading">
            Tools
          </h2>
          <div>
            <PrepToolsRow />
            <LocalizedClientLink
              href="/brew/tools"
              className="mt-4 inline-block text-ink underline underline-offset-4 hover:text-matcha-dark text-storefront-small"
            >
              About the tools →
            </LocalizedClientLink>
          </div>
        </div>
      </section>

      <TeasForMethod method={method} countryCode={countryCode} />

      {method.faq.length > 0 && (
        <section aria-labelledby="faq-heading" className={SECTION}>
          <div className="content-container grid gap-8 py-12 small:grid-cols-[1fr_2fr] small:py-16">
            <div className="flex flex-col gap-2">
              <h2 id="faq-heading" className="editorial-heading">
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
            <h2 id="more-heading" className="editorial-heading">
              More ways to prepare
            </h2>
            <LocalizedClientLink
              href="/brew"
              className="text-ink underline underline-offset-4 hover:text-matcha-dark text-storefront-small"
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
