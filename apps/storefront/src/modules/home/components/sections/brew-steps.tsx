import Image from "next/image"

import { photos } from "@lib/brand"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export const BREW_STEPS = [
  {
    title: "Sift",
    body: "Sift 2g of matcha (one heaped bamboo scoop, or 1 tsp) into a warm bowl.",
  },
  {
    title: "Pour",
    body: "Add 70ml of water at about 75°C (165°F). Never boiling.",
  },
  {
    title: "Whisk",
    body: "Whisk briskly in a W-shape for 15–20 seconds until a fine foam forms. Drink right away.",
  },
]

export default function BrewSteps() {
  return (
    <section className="border-t border-mist bg-paper-light grid small:grid-cols-12">
      <div className="small:col-span-5 order-2 small:order-1 flex flex-col justify-center gap-8 px-5 py-14 small:px-12 large:px-16 small:py-20">
        <div className="flex flex-col gap-3">
          <Eyebrow>Brew in 60 seconds</Eyebrow>
          <h2 className="editorial-heading text-3xl xsmall:text-4xl small:text-[2.75rem]">
            One bowl, three steps
          </h2>
        </div>

        <ol className="divide-y divide-mist border-y border-mist max-w-lg">
          {BREW_STEPS.map((step, i) => (
            <li
              key={step.title}
              className="py-5 grid grid-cols-[2.25rem_1fr] gap-4 items-baseline"
            >
              <span className="font-display text-lg text-ink-muted tabular-nums">
                0{i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-serif text-xl text-ink">
                  {step.title}
                </span>
                <p className="text-sm text-ink-soft leading-relaxed">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <LocalizedClientLink href="/brew" className="btn-outline self-start">
          Lattes, koicha and more
        </LocalizedClientLink>
      </div>

      <div className="small:col-span-7 order-1 small:order-2 relative min-h-[380px] xsmall:min-h-[460px] small:min-h-[600px] border-b small:border-b-0 small:border-l border-mist overflow-hidden bg-paper-deep">
        <Image
          src={photos.whisking}
          alt="A bamboo whisk frothing bright green matcha in a dark bowl"
          fill
          sizes="(min-width: 1024px) 58vw, 100vw"
          className="object-cover object-center"
        />
      </div>
    </section>
  )
}
