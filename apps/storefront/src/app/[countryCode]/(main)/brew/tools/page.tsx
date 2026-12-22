import { Metadata } from "next"
import Image from "next/image"

import { brand } from "@lib/brand"
import { PREP_ILLUSTRATIONS } from "@lib/preparation"
import {
  PREP_TOOLS,
  TOOL_SUBSTITUTES,
  WHISK_CARE,
} from "@lib/preparation/tools"
import { toolsItemListJsonLd } from "@lib/preparation/structured-data"
import {
  buildAlternates,
  buildOpenGraph,
  canonicalUrl,
  serializeJsonLd,
} from "@lib/util/seo"
import ReferencePageSchema from "@modules/editorial/reference-page-schema"
import PrepToolsRow from "@modules/brew/components/prep-tools-row"
import ToolsList from "@modules/brew/components/tools-list"
import WhiskCare from "@modules/brew/components/whisk-care"
import AiImageCaption from "@modules/common/components/ai-image-caption"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const TOOLS_DESCRIPTION =
  "The five tools for whisking matcha, what to use if you are missing one, and how to rinse and dry a bamboo whisk."

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Matcha tools and whisk care | ${brand.name}`
  return {
    title,
    description: TOOLS_DESCRIPTION,
    alternates: buildAlternates("/brew/tools", countryCode),
    openGraph: buildOpenGraph({
      title,
      description: TOOLS_DESCRIPTION,
      path: "/brew/tools",
      countryCode,
      images: [
        {
          url: PREP_ILLUSTRATIONS.tools.src,
          alt: PREP_ILLUSTRATIONS.tools.alt,
        },
      ],
    }),
  }
}

const SECTION = "border-b border-mist"
const LINK =
  "text-ink underline underline-offset-4 hover:text-matcha-dark text-storefront-small"

export default async function BrewToolsPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  const itemListLd = toolsItemListJsonLd({
    tools: PREP_TOOLS,
    pageUrl: canonicalUrl("/brew/tools", countryCode),
    setUrl: canonicalUrl("/products/ritual-preparation-set", countryCode),
  })

  return (
    <>
      <ReferencePageSchema path="/brew/tools" countryCode={countryCode} />
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            itemListLd as Parameters<typeof serializeJsonLd>[0]
          ),
        }}
      />
      <section className={SECTION}>
        <div className="content-container flex max-w-reading flex-col gap-4 py-12 small:py-16">
          <LocalizedClientLink href="/brew" className={LINK}>
            How to brew
          </LocalizedClientLink>
          <h1 className="display text-storefront-section small:text-storefront-display">The tools</h1>
          <p className="leading-relaxed text-ink-soft">
            Five simple tools. A bowl, a whisk and a sieve are the ones that
            matter most.
          </p>
        </div>
      </section>

      <section aria-labelledby="tools-list-heading" className={SECTION}>
        <div className="content-container grid gap-8 py-12 small:grid-cols-2 small:gap-6 small:py-16">
          <div className="self-start">
            <div className="relative aspect-[3/2] w-full bg-paper-deep">
              <Image
                src={PREP_ILLUSTRATIONS.tools.src}
                alt={PREP_ILLUSTRATIONS.tools.alt}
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
            <h2 id="tools-list-heading" className="editorial-heading">
              What you need
            </h2>
            <ToolsList tools={PREP_TOOLS} />
          </div>
        </div>
      </section>

      <section aria-labelledby="substitutes-heading" className={SECTION}>
        <div className="content-container flex max-w-reading flex-col gap-5 py-12 small:py-16">
          <h2 id="substitutes-heading" className="editorial-heading">
            No tools yet?
          </h2>
          <dl className="flex flex-col divide-y divide-mist border-y border-mist">
            {TOOL_SUBSTITUTES.map(({ q, a }) => (
              <div key={q} className="flex flex-col gap-1 py-4">
                <dt className="label-eyebrow text-ink">{q}</dt>
                <dd className="text-sm leading-relaxed text-ink-soft">{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section
        id="care"
        aria-labelledby="care-heading"
        className={`${SECTION} scroll-mt-24 small:scroll-mt-32`}
      >
        <div className="content-container grid gap-8 py-12 small:grid-cols-2 small:gap-6 small:py-16">
          <div className="relative aspect-square w-full self-start bg-paper-deep">
            <Image
              src={PREP_ILLUSTRATIONS.toolsCare.src}
              alt={PREP_ILLUSTRATIONS.toolsCare.alt}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-5">
            <h2 id="care-heading" className="editorial-heading">
              Whisk care
            </h2>
            <WhiskCare steps={WHISK_CARE} />
          </div>
        </div>
      </section>

      <section className="content-container flex flex-col gap-4 py-12 small:py-16">
        <PrepToolsRow />
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <LocalizedClientLink href="/brew" className={LINK}>
            How to brew →
          </LocalizedClientLink>
          <LocalizedClientLink href="/brew#first-bowl" className={LINK}>
            Your first bowl →
          </LocalizedClientLink>
          <LocalizedClientLink href="/journal/how-to-choose-a-chawan" className={LINK}>
            How to choose a chawan →
          </LocalizedClientLink>
          <LocalizedClientLink href="/journal/how-to-choose-a-matcha-whisk-chasen" className={LINK}>
            How to choose a whisk →
          </LocalizedClientLink>
          <LocalizedClientLink href="/journal/how-to-clean-and-maintain-a-matcha-whisk" className={LINK}>
            Maintain your whisk →
          </LocalizedClientLink>
        </div>
      </section>
    </>
  )
}
