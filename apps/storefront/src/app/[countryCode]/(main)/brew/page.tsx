import { Metadata } from "next"
import Image from "next/image"

import { brand, photos } from "@lib/brand"
import {
  PREP_ILLUSTRATIONS,
  PREP_METHOD_ORDER,
  PREP_METHODS,
} from "@lib/preparation"
import { PREP_TOOLS } from "@lib/preparation/tools"
import { TROUBLESHOOTING } from "@lib/preparation/troubleshooting"
import {
  BREW_MODIFIED_AT,
  BREW_PUBLISHED_AT,
  brewArticleJsonLd,
} from "@lib/preparation/structured-data"
import {
  buildAlternates,
  buildOpenGraph,
  canonicalUrl,
  getCanonicalBase,
  serializeJsonLd,
} from "@lib/util/seo"
import BrewHero from "@modules/brew/components/brew-hero"
import MethodFilter from "@modules/brew/components/method-filter"
import MethodSection from "@modules/brew/components/method-section"
import PrepSteps from "@modules/brew/components/prep-steps"
import PrepToolsRow from "@modules/brew/components/prep-tools-row"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PreparationClip from "@modules/content/components/preparation-clip"

const BREW_DESCRIPTION =
  "How to whisk usucha and koicha, make a matcha latte and an evening hojicha latte, with the tea that suits each."

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `How to brew matcha | ${brand.name}`
  return {
    title,
    description: BREW_DESCRIPTION,
    alternates: buildAlternates("/brew", countryCode),
    openGraph: buildOpenGraph({
      type: "article",
      title,
      description: BREW_DESCRIPTION,
      path: "/brew",
      countryCode,
      publishedTime: BREW_PUBLISHED_AT,
      modifiedTime: BREW_MODIFIED_AT,
      images: [
        {
          url: PREP_ILLUSTRATIONS.hero.src,
          alt: PREP_ILLUSTRATIONS.hero.alt,
        },
      ],
    }),
  }
}

const METHODS = PREP_METHOD_ORDER.map((id) => PREP_METHODS[id])

const SECTION = "border-b border-mist"
const INNER = "content-container flex flex-col gap-8 py-12 small:py-16"

export default async function BrewPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  const articleLd = brewArticleJsonLd({
    headline: "How to brew matcha",
    description: BREW_DESCRIPTION,
    imageSrc: PREP_ILLUSTRATIONS.hero.src,
    pageUrl: canonicalUrl("/brew", countryCode),
    siteUrl: getCanonicalBase(),
    brandName: brand.name,
  })

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            articleLd as Parameters<typeof serializeJsonLd>[0]
          ),
        }}
      />
      <BrewHero />

      <section id="first-bowl" aria-labelledby="first-bowl-heading" className={`${SECTION} scroll-mt-24 small:scroll-mt-32`}>
        <div className={INNER}>
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 id="first-bowl-heading" className="editorial-heading">
              Your first bowl
            </h2>
            <p className="leading-relaxed text-ink-soft">
              Three steps and about a minute. This is usucha, the everyday bowl.
            </p>
          </div>
          <PrepSteps steps={PREP_METHODS.usucha.steps} variant="illustrated" />
          <PreparationClip
            src="/video/guirui/whisking-matcha.mp4"
            poster={photos.whisking}
            label="Watch the whisking motion"
            caption="A bamboo whisk moves briskly through the matcha to form a fine foam."
            width={450}
            height={600}
          />
        </div>
      </section>

      <section aria-labelledby="ways-heading" className={SECTION}>
        <div className={INNER}>
          <div className="flex flex-col gap-2">
            <h2 id="ways-heading" className="editorial-heading">
              Ways to prepare
            </h2>
          </div>
          <LocalizedClientLink
            href="/journal/koicha-vs-usucha"
            className="self-start text-storefront-small underline underline-offset-4 hover:text-matcha"
          >
            Compare koicha and usucha →
          </LocalizedClientLink>
          <MethodFilter methods={METHODS} />
        </div>
      </section>

      {METHODS.map((method) => (
        <MethodSection key={method.id} method={method} />
      ))}

      <section id="tools" aria-labelledby="tools-heading" className={`${SECTION} scroll-mt-24 small:scroll-mt-32`}>
        <div className="content-container grid gap-8 py-12 small:grid-cols-2 small:gap-6 small:py-16">
          <div className="relative aspect-[3/2] w-full self-start bg-paper-deep">
            <Image
              src={PREP_ILLUSTRATIONS.tools.src}
              alt={PREP_ILLUSTRATIONS.tools.alt}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h2 id="tools-heading" className="editorial-heading">
                The tools
              </h2>
            </div>
            <ul className="divide-y divide-mist border-y border-mist">
              {PREP_TOOLS.map(({ id, name, purpose }) => (
                <li key={id} className="flex flex-col gap-1 py-3 small:flex-row small:gap-4">
                  <span className="label-eyebrow shrink-0 text-ink small:w-52">{name}</span>
                  <span className="text-sm leading-relaxed text-ink-soft">{purpose}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <h3 className="font-serif text-storefront-card text-ink">Whisk care</h3>
              <p className="text-sm leading-relaxed text-ink-soft">
                Rinse the whisk in warm water only, no soap. Dry it upright, or
                on a whisk rest, so the prongs keep their shape.
              </p>
            </div>
            <LocalizedClientLink
              href="/brew/tools"
              className="self-start text-storefront-small underline underline-offset-4 hover:text-matcha"
            >
              All about the tools →
            </LocalizedClientLink>
            <PrepToolsRow />
          </div>
        </div>
      </section>

      <section aria-labelledby="trouble-heading" className={SECTION}>
        <div className="content-container grid gap-8 py-12 small:grid-cols-[1fr_2fr] small:py-16">
          <div className="flex flex-col gap-2">
            <h2 id="trouble-heading" className="editorial-heading">
              If it goes wrong
            </h2>
          </div>
          <div className="max-w-2xl border-t border-mist">
            {TROUBLESHOOTING.map(({ q, a }) => (
              <details key={q} className="group border-b border-mist">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-ink [&::-webkit-details-marker]:hidden text-storefront-small">
                  {q}
                  <span aria-hidden className="group-open:hidden">+</span>
                  <span aria-hidden className="hidden group-open:inline">–</span>
                </summary>
                <p className="pb-4 text-sm leading-relaxed text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="content-container py-12 small:py-16">
        <LocalizedClientLink href="/#lineup" className="btn-ink">
          Shop matcha and hojicha
        </LocalizedClientLink>
      </section>
    </>
  )
}
