import Image from "next/image"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { WHOLESALE_GUIDES, getWholesaleGuide } from "@/lib/guides/guides"
import { extractGuideHeadings } from "@/lib/guides/headings"
import {
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
} from "@/lib/guides/structured-data"
import { listRegions } from "@/lib/data/regions"
import {
  DEFAULT_COUNTRY_CODE,
  STORE_NAME,
  buildWholesaleOpenGraph,
  getDefaultCountryCode,
  getSiteOrigin,
  listCountryCodes,
} from "@/lib/util/site"
import AiImageCaption from "@/modules/common/components/ai-image-caption"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import GuideBody from "@/modules/guides/components/guide-body"
import GuideDirectory from "@/modules/guides/components/guide-directory"

type Props = {
  params: Promise<{ countryCode: string; slug: string }>
}

const toJsonLd = (data: unknown) =>
  JSON.stringify(data).replace(/</g, "\\u003c")

const formatDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  })

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ countryCode, slug }, origin, regions] = await Promise.all([
    params,
    getSiteOrigin(),
    listRegions(),
  ])
  const guide = getWholesaleGuide(slug)
  if (!guide) notFound()

  const defaultCountry = getDefaultCountryCode(regions) || DEFAULT_COUNTRY_CODE
  const title = `${guide.title} | ${STORE_NAME}`

  return {
    title,
    description: guide.metaDescription,
    alternates: {
      canonical: `${origin}/${countryCode}/guides/${slug}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}/guides/${slug}`,
          ])
        ),
        "x-default": `${origin}/${defaultCountry}/guides/${slug}`,
      },
    },
    openGraph: buildWholesaleOpenGraph({
      origin,
      countryCode,
      path: `/guides/${slug}`,
      type: "article",
      title: guide.title,
      description: guide.metaDescription,
      publishedTime: guide.publishedAt,
      modifiedTime: guide.publishedAt,
      images: [{ url: guide.hero.src, alt: guide.hero.alt }],
    }),
  }
}

export default async function WholesaleGuidePage({ params }: Props) {
  const [{ countryCode, slug }, origin] = await Promise.all([
    params,
    getSiteOrigin(),
  ])
  const guide = getWholesaleGuide(slug)
  if (!guide) notFound()

  const pageUrl = `${origin}/${countryCode}/guides/${slug}`
  const articleLd = guideArticleJsonLd(guide, {
    pageUrl,
    siteUrl: origin,
    brandName: "Guirui Matcha",
  })
  const faqLd = guideFaqJsonLd(guide.faq)
  const breadcrumbs = guideBreadcrumbJsonLd([
    { name: "Home", url: `${origin}/${countryCode}` },
    { name: "Guides", url: `${origin}/${countryCode}/guides` },
    { name: guide.title, url: pageUrl },
  ])
  const sections = extractGuideHeadings(guide.blocks)
  const others = WHOLESALE_GUIDES.filter((g) => g.slug !== slug).slice(0, 3)

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(articleLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(breadcrumbs) }}
      />
      {faqLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLd(faqLd) }}
        />
      ) : null}

      <article>
        <header className="content-container flex max-w-3xl flex-col gap-4 py-12 small:py-16">
          <h1 className="display text-4xl small:text-5xl">{guide.title}</h1>
          <p className="text-lg leading-relaxed text-ink-soft">{guide.dek}</p>
          <p className="label-eyebrow">
            <time dateTime={guide.publishedAt}>
              {formatDate(guide.publishedAt)}
            </time>
            {" · "}
            {guide.readMinutes} min read
          </p>
        </header>

        <div className="content-container pb-12 small:pb-16">
          <div className="relative aspect-[16/9] w-full bg-paper-deep">
            <Image
              src={guide.hero.src}
              alt={guide.hero.alt}
              fill
              priority
              sizes="(min-width: 1440px) 1280px, 100vw"
              className="object-cover"
            />
          </div>
          <AiImageCaption />
        </div>

        <div className="content-container grid gap-10 pb-16 small:grid-cols-[240px_minmax(0,1fr)] small:gap-14 small:pb-20">
          <GuideDirectory
            currentSlug={guide.slug}
            sections={sections}
            hasFaq={guide.faq.length > 0}
            guides={WHOLESALE_GUIDES}
          />
          <div className="min-w-0 max-w-3xl">
            <GuideBody blocks={guide.blocks} />
          </div>
        </div>
      </article>

      {guide.faq.length > 0 ? (
        <section aria-labelledby="guide-faq-heading" className="border-t border-mist">
          <div className="content-container grid gap-8 py-12 small:grid-cols-[1fr_2fr] small:py-16">
            <h2 id="guide-faq-heading" className="font-serif text-2xl text-ink scroll-mt-24">
              Common questions
            </h2>
            <div className="flex max-w-2xl flex-col divide-y divide-mist border-y border-mist">
              {guide.faq.map((item) => (
                <details key={item.q} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-6 py-4 text-sm font-medium text-ink hover:text-matcha [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span aria-hidden="true" className="text-lg leading-none">
                      +
                    </span>
                  </summary>
                  <p className="pb-5 text-sm leading-relaxed text-ink-soft">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="more-guides-heading" className="border-t border-mist">
        <div className="content-container flex flex-col gap-6 py-12 small:py-16">
          <h2 id="more-guides-heading" className="font-serif text-2xl text-ink">
            More wholesale guides
          </h2>
          <ul className="grid gap-6 small:grid-cols-3">
            {others.map((other) => (
              <li key={other.slug}>
                <LocalizedClientLink
                  href={`/guides/${other.slug}`}
                  className="group flex flex-col gap-2"
                >
                  <h3 className="font-serif text-lg text-ink group-hover:underline group-hover:underline-offset-4">
                    {other.title}
                  </h3>
                  <p className="text-sm text-ink-soft">{other.dek}</p>
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
          <LocalizedClientLink
            href="/guides"
            className="text-sm underline underline-offset-4 hover:text-matcha"
          >
            &larr; All wholesale guides
          </LocalizedClientLink>
        </div>
      </section>
    </>
  )
}
