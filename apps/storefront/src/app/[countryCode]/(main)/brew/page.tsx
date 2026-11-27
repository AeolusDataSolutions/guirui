import { Metadata } from "next"
import Image from "next/image"

import { brand, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"

export const metadata: Metadata = {
  title: `How to brew matcha | ${brand.name}`,
  description:
    "How to whisk usucha and koicha, make a matcha latte and an evening hojicha latte, with the grade that suits each.",
  alternates: { canonical: canonicalUrl("/brew") },
}

const PREPARATION_PHOTOS = [
  {
    step: "01",
    src: photos.sifting,
    alt: "Fine matcha powder falling through a sieve into a white bowl",
    caption: "Sift",
  },
  {
    step: "02",
    src: photos.whisking,
    alt: "A bamboo whisk frothing bright green matcha in a dark bowl",
    caption: "Whisk",
  },
  {
    step: "03",
    src: photos.icedLatte,
    alt: "Whisked matcha being poured over iced milk in a glass",
    caption: "Pour over ice",
  },
]

type Recipe = {
  label: string
  title: string
  quantities: { label: string; value: string }[]
  grades: { label: string; handle: string }[]
  steps: string[]
}

const RECIPES: Recipe[] = [
  {
    label: "Usucha · thin tea",
    title: "The everyday bowl",
    quantities: [
      { label: "Matcha", value: "2g (1 scoop)" },
      { label: "Water", value: "70ml" },
      { label: "Temp", value: "75°C / 165°F" },
    ],
    grades: [
      { label: "03 Grove", handle: "03-grove-matcha" },
      { label: "04 Ridge", handle: "04-ridge-matcha" },
    ],
    steps: [
      "Sift 2g (one heaped bamboo scoop) into a warm bowl.",
      "Add 70ml of water at about 75°C (165°F).",
      "Whisk quickly in a W-shape for 15–20 seconds until a fine foam forms.",
    ],
  },
  {
    label: "Koicha · thick tea",
    title: "Slow and concentrated",
    quantities: [
      { label: "Matcha", value: "4g" },
      { label: "Water", value: "30–40ml" },
      { label: "Temp", value: "70°C / 160°F" },
    ],
    grades: [{ label: "05 Summit", handle: "05-summit-matcha" }],
    steps: [
      "Sift 4g into a warm bowl.",
      "Add 30–40ml of water at about 70°C (160°F).",
      "Knead slowly with the whisk, without foaming, into a glossy, thick tea.",
    ],
  },
  {
    label: "Latte · hot or iced",
    title: "The matcha latte",
    quantities: [
      { label: "Shot", value: "2–3g · 40ml" },
      { label: "Temp", value: "75°C" },
      { label: "Milk", value: "180ml" },
    ],
    grades: [
      { label: "01 Mist", handle: "01-mist-matcha" },
      { label: "02 Dew", handle: "02-dew-matcha" },
    ],
    steps: [
      "Whisk 2–3g with 40ml of water at about 75°C into a smooth shot.",
      "Pour over 180ml of steamed milk, or over ice and cold milk.",
      "Sweeten lightly if you like. Oat milk is a favourite.",
    ],
  },
  {
    label: "Evening · low caffeine",
    title: "Hojicha latte",
    quantities: [
      { label: "Paste", value: "2–3g · 30ml" },
      { label: "Temp", value: "80°C" },
      { label: "Milk", value: "150ml steamed" },
    ],
    grades: [{ label: "06 Ember", handle: "06-ember-hojicha" }],
    steps: [
      "Whisk 2–3g of hojicha with 30ml of water at about 80°C into a paste.",
      "Top with 150ml of steamed milk.",
      "A little honey brings out the caramel notes.",
    ],
  },
]

export default function BrewPage() {
  return (
    <>
      <EditorialTitleHeader
        eyebrow="Brew"
        title="Sift. Pour. Whisk."
        intro={
          <p>
            Good matcha needs three things: water that is hot but not boiling, a
            bamboo whisk, and about a minute. Here is how we prepare each grade.
          </p>
        }
      />

      <section
        aria-label="Making a matcha latte"
        className="border-b border-mist bg-paper-light"
      >
        <div className="content-container py-10 small:py-16">
          <div className="grid grid-cols-1 xsmall:grid-cols-3 gap-6 small:gap-8">
            {PREPARATION_PHOTOS.map(({ step, src, alt, caption }, index) => (
              <figure key={src} className="flex flex-col gap-3">
                <div className="relative aspect-[4/5] overflow-hidden border border-mist bg-paper-deep">
                  <Image
                    src={src}
                    alt={alt}
                    fill
                    priority={index < 2}
                    fetchPriority={index === 0 ? "high" : undefined}
                    sizes="(min-width: 1024px) 28vw, (min-width: 512px) 30vw, 100vw"
                    className="object-cover object-center"
                  />
                </div>
                <figcaption className="flex items-baseline justify-between border-t border-mist pt-2.5">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">
                    {caption}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {step}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {RECIPES.map((recipe, index) => (
        <section
          key={recipe.title}
          className={clx(
            "border-b border-mist",
            index % 2 === 1 ? "bg-paper-deep/45" : "bg-paper"
          )}
        >
          <div className="content-container py-12 small:py-20 grid small:grid-cols-12 gap-8 small:gap-12 items-start">
            <div className="small:col-span-5 flex flex-col gap-5 max-w-[440px]">
              <div className="flex flex-col gap-2">
                <Eyebrow>{recipe.label}</Eyebrow>
                <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
                  {recipe.title}
                </h2>
              </div>

              <dl className="grid grid-cols-3 border border-mist-strong bg-paper-light divide-x divide-mist">
                {recipe.quantities.map((qty) => (
                  <div key={qty.label} className="px-3 py-3 flex flex-col gap-1">
                    <dt className="label-eyebrow text-[10px]">{qty.label}</dt>
                    <dd className="font-mono text-xs text-ink tabular-nums">
                      {qty.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <span className="label-eyebrow">Best with:</span>
                {recipe.grades.map((grade) => (
                  <LocalizedClientLink
                    key={grade.handle}
                    href={`/products/${grade.handle}`}
                    className="font-mono text-xs uppercase tracking-[0.12em] text-ink border-b border-mist-strong pb-0.5 transition-colors hover:text-matcha hover:border-matcha"
                  >
                    {grade.label}
                  </LocalizedClientLink>
                ))}
              </div>
            </div>

            <div className="small:col-span-7 w-full max-w-[520px]">
              <ol className="border-y border-mist divide-y divide-mist">
                {recipe.steps.map((step, i) => (
                  <li
                    key={step}
                    className="grid grid-cols-[2.5rem_1fr] gap-4 py-5 items-baseline"
                  >
                    <span className="font-mono text-xs tracking-[0.12em] text-matcha tabular-nums">
                      0{i + 1}
                    </span>
                    <span className="text-base text-ink-soft leading-relaxed">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      ))}

      <section className="border-b border-mist bg-paper-light">
        <div className="content-container py-12 small:py-20 grid small:grid-cols-12 gap-10 small:gap-12 items-center">
          <div className="small:col-span-6 flex flex-col gap-4 max-w-[460px]">
            <Eyebrow>Tools</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
              What you need
            </h2>
            <p className="text-base text-ink-soft leading-relaxed">
              A wide bowl (chawan) and a 100-prong bamboo whisk (chasen) make it
              easy to get a fine foam. Our Whisk &amp; Bowl Set has both.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <LocalizedClientLink
                href="/products/whisk-and-bowl-set"
                className="btn-ink"
              >
                Shop the Whisk &amp; Bowl Set
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/products/ritual-starter"
                className="font-mono text-xs uppercase tracking-[0.14em] text-ink border-b border-mist-strong pb-1.5 transition-colors hover:text-matcha hover:border-matcha"
              >
                Or build a Ritual Starter →
              </LocalizedClientLink>
            </div>
          </div>

          <figure className="small:col-span-6 small:justify-self-end w-full max-w-[440px]">
            <div className="relative aspect-square overflow-hidden border border-mist bg-paper">
              <Image
                src="/images/products/whisk-and-bowl-1.webp"
                alt="Stoneware chawan matcha bowl alongside a 100-prong bamboo chasen whisk and scoop"
                fill
                loading="lazy"
                sizes="(min-width: 1024px) 440px, 100vw"
                className="object-cover object-center"
              />
            </div>
            <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              Stoneware chawan &amp; 100-prong bamboo chasen
            </figcaption>
          </figure>
        </div>
      </section>
    </>
  )
}
