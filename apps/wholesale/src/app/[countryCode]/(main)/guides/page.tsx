import Image from "next/image"
import type { Metadata } from "next"

import { WHOLESALE_GUIDES } from "@/lib/guides/guides"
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

const GUIDES_DESCRIPTION =
  "Café, bakery, and tea-bar playbooks for buying 1 kg wholesale matcha and hojicha: grade selection, drink yields, and bar workflows."

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const [{ countryCode }, origin, regions] = await Promise.all([
    params,
    getSiteOrigin(),
    listRegions(),
  ])
  const defaultCountry = getDefaultCountryCode(regions) || DEFAULT_COUNTRY_CODE
  const title = `Wholesale Café & Barista Guides | ${STORE_NAME}`

  return {
    title,
    description: GUIDES_DESCRIPTION,
    alternates: {
      canonical: `${origin}/${countryCode}/guides`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}/guides`,
          ])
        ),
        "x-default": `${origin}/${defaultCountry}/guides`,
      },
    },
    openGraph: buildWholesaleOpenGraph({
      origin,
      countryCode,
      path: "/guides",
      title,
      description: GUIDES_DESCRIPTION,
    }),
  }
}

export default function WholesaleGuidesPage() {
  return (
    <div className="content-container py-12 small:py-20">
      <header className="max-w-2xl space-y-4 border-b border-mist pb-10">
        <h1 className="display text-4xl small:text-5xl">
          Café &amp; kitchen guides
        </h1>
        <p className="text-ink-soft leading-relaxed">
          Practical notes for cafés, bakeries, and tea bars pouring single-origin
          matcha and roasted hojicha from Fanjing Mountain.
        </p>
      </header>

      <section aria-label="Wholesale guides" className="py-12">
        <ul className="grid gap-x-6 gap-y-12 small:grid-cols-3">
          {WHOLESALE_GUIDES.map((guide, index) => (
            <li key={guide.slug}>
              <LocalizedClientLink
                href={`/guides/${guide.slug}`}
                className="group flex h-full flex-col"
              >
                <div className="relative aspect-[16/9] w-full bg-paper-deep">
                  <picture>
                    <source
                      media="(max-width: 767px)"
                      type="image/avif"
                      srcSet={guide.hero.src.replace("/guides/", "/guides/cards/").replace(".webp", ".avif")}
                    />
                    <Image
                      src={guide.hero.src}
                      alt={guide.hero.alt}
                      fill
                      loading={index === 0 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : "low"}
                      sizes="(min-width: 1024px) 33vw, 100vw"
                      className="object-cover"
                    />
                  </picture>
                </div>
                <div className="flex flex-1 flex-col gap-2 pt-4">
                  <h2 className="font-serif text-xl text-ink group-hover:underline group-hover:underline-offset-4">
                    {guide.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {guide.dek}
                  </p>
                </div>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
        <AiImageCaption className="mt-4" />
      </section>

      <section className="border-t border-mist pt-10 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-serif text-2xl text-ink">
            Ready to test all six teas on your bar?
          </h2>
          <p className="text-sm text-ink-soft">
            Approved wholesale accounts can order a 6 &times; 20 g sample
            box.
          </p>
        </div>
        <LocalizedClientLink href="/apply" className="btn-ink">
          Apply for wholesale
        </LocalizedClientLink>
      </section>
    </div>
  )
}
