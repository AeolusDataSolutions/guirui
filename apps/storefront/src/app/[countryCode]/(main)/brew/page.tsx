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
import { canonicalUrl } from "@lib/util/seo"
import BrewHero from "@modules/brew/components/brew-hero"
import MethodFilter from "@modules/brew/components/method-filter"
import MethodSection from "@modules/brew/components/method-section"
import PrepSteps from "@modules/brew/components/prep-steps"
import PrepToolsRow from "@modules/brew/components/prep-tools-row"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PreparationClip from "@modules/content/components/preparation-clip"

export const metadata: Metadata = {
  title: `How to brew matcha | ${brand.name}`,
  description:
    "How to whisk usucha and koicha, make a matcha latte and an evening hojicha latte, with the grade that suits each.",
  alternates: { canonical: canonicalUrl("/brew") },
  openGraph: {
    images: [
      {
        url: PREP_ILLUSTRATIONS.hero.src,
        alt: PREP_ILLUSTRATIONS.hero.alt,
      },
    ],
  },
}

const METHODS = PREP_METHOD_ORDER.map((id) => PREP_METHODS[id])

const SECTION = "border-b border-mist"
const INNER = "content-container flex flex-col gap-8 py-12 small:py-16"

export default function BrewPage() {
  return (
    <>
      <BrewHero />

      <section id="first-bowl" aria-labelledby="first-bowl-heading" className={`${SECTION} scroll-mt-24 small:scroll-mt-32`}>
        <div className={INNER}>
          <div className="flex max-w-2xl flex-col gap-2">
            <Eyebrow>Start here</Eyebrow>
            <h2 id="first-bowl-heading" className="editorial-heading text-4xl">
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
            <Eyebrow>Methods</Eyebrow>
            <h2 id="ways-heading" className="editorial-heading text-4xl">
              Ways to prepare
            </h2>
          </div>
          <MethodFilter methods={METHODS} />
        </div>
      </section>

      {METHODS.map((method) => (
        <MethodSection key={method.id} method={method} />
      ))}

      <section id="tools" aria-labelledby="tools-heading" className={`${SECTION} scroll-mt-24 small:scroll-mt-32`}>
        <div className="content-container grid gap-8 py-10 small:grid-cols-2 small:gap-12 small:py-14">
          <div className="relative aspect-[3/2] w-full self-start border-rule border-ink">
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
              <Eyebrow>Tools</Eyebrow>
              <h2 id="tools-heading" className="editorial-heading text-4xl">
                The tools
              </h2>
            </div>
            <ul className="divide-y divide-ink/20 border-y-rule border-ink">
              {PREP_TOOLS.map(({ id, name, purpose }) => (
                <li key={id} className="flex flex-col gap-1 py-3 small:flex-row small:gap-4">
                  <span className="label-eyebrow shrink-0 text-ink small:w-52">{name}</span>
                  <span className="text-sm leading-relaxed text-ink-soft">{purpose}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <Eyebrow>Care</Eyebrow>
              <p className="text-sm leading-relaxed text-ink-soft">
                Rinse the whisk in warm water only, no soap. Dry it upright, or
                on a whisk rest, so the prongs keep their shape.
              </p>
            </div>
            <LocalizedClientLink
              href="/brew/tools"
              className="self-start font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
            >
              All about the tools →
            </LocalizedClientLink>
            <PrepToolsRow />
          </div>
        </div>
      </section>

      <section aria-labelledby="trouble-heading" className={SECTION}>
        <div className="content-container grid gap-8 py-10 small:grid-cols-[1fr_2fr] small:py-14">
          <div className="flex flex-col gap-2">
            <Eyebrow>Troubleshooting</Eyebrow>
            <h2 id="trouble-heading" className="editorial-heading text-4xl">
              If it goes wrong
            </h2>
          </div>
          <div className="max-w-2xl border-t-rule border-ink">
            {TROUBLESHOOTING.map(({ q, a }) => (
              <details key={q} className="group border-b-rule border-ink">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-mono text-xs uppercase tracking-label text-ink [&::-webkit-details-marker]:hidden">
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

      <section className="content-container py-10 small:py-14">
        <LocalizedClientLink href="/find-your-matcha" className="btn-ink">
          Not sure which grade? Find your matcha
        </LocalizedClientLink>
      </section>
    </>
  )
}
