import { Metadata } from "next"

import { brand } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `How to brew matcha | ${brand.name}`,
  description:
    "How to whisk usucha and koicha, make a matcha latte and an evening hojicha latte, with the grade that suits each.",
}

const RECIPES = [
  {
    label: "Usucha · thin tea",
    title: "The everyday bowl",
    grades: "03 Grove, 04 Ridge",
    steps: [
      "Sift 2g (one heaped bamboo scoop) into a warm bowl.",
      "Add 70ml of water at about 75°C (165°F).",
      "Whisk quickly in a W-shape for 15–20 seconds until a fine foam forms.",
    ],
  },
  {
    label: "Koicha · thick tea",
    title: "Slow and concentrated",
    grades: "05 Summit",
    steps: [
      "Sift 4g into a warm bowl.",
      "Add 30–40ml of water at about 70°C (160°F).",
      "Knead slowly with the whisk, without foaming, into a glossy, thick tea.",
    ],
  },
  {
    label: "Latte · hot or iced",
    title: "The matcha latte",
    grades: "01 Mist, 02 Dew",
    steps: [
      "Whisk 2–3g with 40ml of water at about 75°C into a smooth shot.",
      "Pour over 180ml of steamed milk, or over ice and cold milk.",
      "Sweeten lightly if you like. Oat milk is a favourite.",
    ],
  },
  {
    label: "Evening · low caffeine",
    title: "Hojicha latte",
    grades: "06 Ember",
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
      <PageHeader
        eyebrow="Brew"
        title="Sift. Pour. Whisk."
        intro={
          <p>
            Good matcha needs three things: water that is hot but not boiling, a
            bamboo whisk, and about a minute. Here is how we prepare each grade.
          </p>
        }
      />
      {RECIPES.map((r) => (
        <ContentRow key={r.title} label={r.label} title={r.title}>
          <ol className="flex flex-col gap-3">
            {r.steps.map((step, i) => (
              <li key={step} className="grid grid-cols-[2rem_1fr]">
                <span className="font-mono text-ink-muted">0{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="font-mono text-xs uppercase tracking-label">Best with: {r.grades}</p>
        </ContentRow>
      ))}
      <ContentRow label="Tools" title="What you need">
        <p>
          A wide bowl (chawan) and a 100-prong bamboo whisk (chasen) make it
          easy to get a fine foam. Our Whisk & Bowl Set has both.
        </p>
        <LocalizedClientLink href="/products/whisk-and-bowl-set" className="btn-ink self-start">
          Shop the Whisk & Bowl Set
        </LocalizedClientLink>
      </ContentRow>
    </>
  )
}
