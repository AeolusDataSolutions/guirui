import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { PREP_METHODS } from "../methods.ts"
import { PREP_TOOLS } from "../tools.ts"
import {
  BREW_MODIFIED_AT,
  BREW_PUBLISHED_AT,
  brewArticleJsonLd,
  ingredientsFor,
  recipeJsonLd,
  toolsItemListJsonLd,
} from "../structured-data.ts"

const opts = {
  pageUrl: "https://example.com/us/brew/usucha",
  siteUrl: "https://example.com/",
  brandName: "Guirui",
}

describe("ingredientsFor", () => {
  it("usucha", () => {
    assert.deepEqual(ingredientsFor(PREP_METHODS.usucha), [
      "2 g matcha",
      "70 ml water at 75°C / 167°F",
    ])
  })
  it("matcha-latte", () => {
    assert.deepEqual(ingredientsFor(PREP_METHODS["matcha-latte"]), [
      "2–3 g matcha",
      "40 ml water at 75°C / 167°F",
      "180 ml milk",
    ])
  })
  it("hojicha-latte", () => {
    assert.deepEqual(ingredientsFor(PREP_METHODS["hojicha-latte"]), [
      "2–3 g hojicha",
      "30 ml water at 80°C / 176°F",
      "150 ml milk",
    ])
  })
  it("koicha", () => {
    assert.deepEqual(ingredientsFor(PREP_METHODS.koicha), [
      "4 g matcha",
      "30–40 ml water at 70°C / 158°F",
    ])
  })
  it("iced-matcha adds ice", () => {
    assert.deepEqual(ingredientsFor(PREP_METHODS["iced-matcha"]), [
      "2 g matcha",
      "70 ml water at 75°C / 167°F",
      "Ice",
    ])
  })
})

describe("recipeJsonLd", () => {
  it("builds a schema.org Recipe", () => {
    const m = PREP_METHODS.usucha
    const ld = recipeJsonLd(m, opts) as Record<string, any>
    assert.equal(ld["@context"], "https://schema.org")
    assert.equal(ld["@type"], "Recipe")
    assert.equal(ld.name, "How to make Usucha")
    assert.equal(ld.description, m.summary)
    assert.deepEqual(ld.image, ["https://example.com/images/brew/method-usucha.webp"])
    assert.equal(ld.totalTime, "PT2M")
    assert.equal(ld.recipeYield, "1 bowl")
    assert.equal(ld.recipeCategory, "Drink")
    assert.equal(ld.keywords, "Usucha, thin tea, matcha")
    assert.deepEqual(ld.author, { "@type": "Organization", name: "Guirui" })
    assert.deepEqual(ld.recipeIngredient, ingredientsFor(m))
    assert.equal(ld.recipeInstructions.length, m.steps.length)
    assert.deepEqual(ld.recipeInstructions[1], {
      "@type": "HowToStep",
      position: 2,
      name: "Pour",
      text: m.steps[1].body,
      url: "https://example.com/us/brew/usucha#step-2",
      image: "https://example.com/images/brew/step-2-pour.webp",
    })
  })

  it("never produces a double slash in image URLs", () => {
    const ld = recipeJsonLd(PREP_METHODS.koicha, opts) as Record<string, any>
    const urls = [...ld.image, ...ld.recipeInstructions.map((s: any) => s.image)]
    for (const u of urls) assert.doesNotMatch(u.replace("https://", ""), /\/\//)
  })

  it("omits image for steps without an illustration", () => {
    const ld = recipeJsonLd(PREP_METHODS["hojicha-latte"], opts) as Record<string, any>
    assert.equal("image" in ld.recipeInstructions[0], false)
    assert.equal("image" in ld.recipeInstructions[1], true)
  })

  it("works without a trailing slash on siteUrl", () => {
    const ld = recipeJsonLd(PREP_METHODS.usucha, { ...opts, siteUrl: "https://example.com" }) as Record<string, any>
    assert.equal(ld.image[0], "https://example.com/images/brew/method-usucha.webp")
  })
})

describe("brewArticleJsonLd", () => {
  it("builds Article JSON-LD with publish and modified dates", () => {
    const ld = brewArticleJsonLd({
      headline: "How to make Usucha",
      description: PREP_METHODS.usucha.metaDescription,
      imageSrc: PREP_METHODS.usucha.illustration.src,
      pageUrl: "https://example.com/us/brew/usucha",
      siteUrl: "https://example.com/",
      brandName: "Guirui Matcha",
    }) as Record<string, any>

    assert.equal(ld["@context"], "https://schema.org")
    assert.equal(ld["@type"], "Article")
    assert.equal(ld.headline, "How to make Usucha")
    assert.equal(ld.datePublished, BREW_PUBLISHED_AT)
    assert.equal(ld.dateModified, BREW_MODIFIED_AT)
    assert.deepEqual(ld.image, ["https://example.com/images/brew/method-usucha.webp"])
    assert.deepEqual(ld.mainEntityOfPage, {
      "@type": "WebPage",
      "@id": "https://example.com/us/brew/usucha",
    })
  })
})

describe("toolsItemListJsonLd", () => {
  it("builds ItemList JSON-LD for tools and the Ritual Preparation Set", () => {
    const ld = toolsItemListJsonLd({
      tools: PREP_TOOLS,
      pageUrl: "https://example.com/us/brew/tools",
      setUrl: "https://example.com/us/products/ritual-preparation-set",
    }) as Record<string, any>

    assert.equal(ld["@context"], "https://schema.org")
    assert.equal(ld["@type"], "ItemList")
    assert.equal(ld.numberOfItems, PREP_TOOLS.length + 1)
    assert.equal(ld.itemListElement[0].url, "https://example.com/us/brew/tools#chasen")
    assert.equal(
      ld.itemListElement[PREP_TOOLS.length].url,
      "https://example.com/us/products/ritual-preparation-set"
    )
  })
})
