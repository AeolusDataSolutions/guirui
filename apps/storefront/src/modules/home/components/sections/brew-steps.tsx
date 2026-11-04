import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"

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
    <section className="border-b-rule border-ink bg-ink text-paper">
      <div className="content-container py-12 small:py-16 grid small:grid-cols-[1fr_2fr] gap-10">
        <div className="flex flex-col gap-4">
          <Eyebrow className="text-paper/60">Brew in 60 seconds</Eyebrow>
          <DisplayHeading className="text-5xl text-paper">
            One bowl, three steps
          </DisplayHeading>
          <LocalizedClientLink
            href="/brew"
            className="font-mono text-xs uppercase tracking-label underline underline-offset-4 hover:text-matcha-pale"
          >
            Lattes, koicha and more →
          </LocalizedClientLink>
        </div>
        <ol className="grid xsmall:grid-cols-3 gap-[1.5px] bg-paper/30 border-rule border-paper/30">
          {BREW_STEPS.map((step, i) => (
            <li key={step.title} className="bg-ink p-6 flex flex-col gap-3">
              <span className="font-mono text-xs text-paper/60">0{i + 1}</span>
              <span className="display text-3xl">{step.title}</span>
              <p className="text-sm text-paper/80 leading-relaxed">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
