import {
  formatRange,
  formatTemp,
  type PrepMethod,
  type PrepStep,
} from "./methods.ts"

function stepIngredients(step: PrepStep, powder: string): string[] {
  const out: string[] = []
  if (step.grams !== undefined) out.push(`${formatRange(step.grams, "g")} ${powder}`)
  if (step.waterMl !== undefined) {
    const temp = step.tempC !== undefined ? ` at ${formatTemp(step.tempC)}` : ""
    out.push(`${formatRange(step.waterMl, "ml")} water${temp}`)
  }
  if (step.milkMl !== undefined) out.push(`${step.milkMl} ml milk`)
  return out
}

export function ingredientsFor(method: PrepMethod): string[] {
  const powder = method.kind === "hojicha" ? "hojicha" : "matcha"
  const items = method.steps.flatMap((step) => stepIngredients(step, powder))
  return method.id === "iced-matcha" ? [...items, "Ice"] : items
}

export function recipeJsonLd(
  method: PrepMethod,
  opts: { pageUrl: string; siteUrl: string; brandName: string },
): Record<string, unknown> {
  const base = opts.siteUrl.replace(/\/+$/, "")
  const abs = (src: string) => `${base}${src}`

  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: `How to make ${method.name}`,
    description: method.summary,
    image: [abs(method.illustration.src)],
    totalTime: method.totalTime,
    recipeYield: method.recipeYield,
    recipeCategory: "Drink",
    keywords: `${method.name}, ${method.gloss}, matcha`,
    author: { "@type": "Organization", name: opts.brandName },
    recipeIngredient: ingredientsFor(method),
    recipeInstructions: method.steps.map((step, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: step.title,
      text: step.body,
      url: `${opts.pageUrl}#step-${i + 1}`,
      ...(step.illustration ? { image: abs(step.illustration.src) } : {}),
    })),
  }
}
