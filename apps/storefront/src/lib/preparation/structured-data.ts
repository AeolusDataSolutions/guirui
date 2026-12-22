import {
  formatRange,
  formatTemp,
  type PrepMethod,
  type PrepStep,
} from "./methods.ts"
import type { PrepTool } from "./tools.ts"

export const BREW_PUBLISHED_AT = "2026-11-23"
export const BREW_MODIFIED_AT = "2026-12-14"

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
    datePublished: method.publishedAt ?? BREW_PUBLISHED_AT,
    dateModified: method.updatedAt,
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

export function brewArticleJsonLd(opts: {
  headline: string
  description: string
  imageSrc: string
  pageUrl: string
  siteUrl: string
  brandName: string
  datePublished?: string
  dateModified?: string
}): Record<string, unknown> {
  const base = opts.siteUrl.replace(/\/+$/, "")
  const imagePath = opts.imageSrc.startsWith("/") ? opts.imageSrc : `/${opts.imageSrc}`
  const org = { "@type": "Organization", name: opts.brandName }

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.headline,
    description: opts.description,
    image: [`${base}${imagePath}`],
    datePublished: opts.datePublished ?? BREW_PUBLISHED_AT,
    dateModified: opts.dateModified ?? BREW_MODIFIED_AT,
    author: org,
    publisher: org,
    mainEntityOfPage: { "@type": "WebPage", "@id": opts.pageUrl },
  }
}

export function toolsItemListJsonLd(opts: {
  tools: readonly PrepTool[]
  setUrl: string
  pageUrl: string
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Matcha preparation tools",
    url: opts.pageUrl,
    numberOfItems: opts.tools.length + 1,
    itemListElement: [
      ...opts.tools.map((tool, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: tool.name,
        description: tool.purpose,
        url: `${opts.pageUrl}#${tool.id}`,
      })),
      {
        "@type": "ListItem",
        position: opts.tools.length + 1,
        name: "Ritual Preparation Set",
        description:
          "A pouring chawan, bamboo whisk, ceramic whisk stand, and bamboo spoon for preparing matcha.",
        url: opts.setUrl,
      },
    ],
  }
}
