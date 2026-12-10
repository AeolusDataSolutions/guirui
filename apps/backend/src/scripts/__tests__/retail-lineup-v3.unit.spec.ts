import {
  LEGACY_RETAIL_HANDLES,
  REFILL_SKUS,
  RETAIL_CATALOG_V3,
  RETAIL_TEA_PRICES,
} from "../retail-catalog-v3"
import {
  categoryIdsFor,
  planMissingVariants,
  planRetailLineupV3,
  planTrioRuleUpdates,
  planVariantImages,
  productInput,
  planWholesalePrices,
} from "../retail-lineup-v3"
import { WHOLESALE_CATALOG } from "../wholesale-catalog"

const product = (handle: string, status = "published") => ({ id: handle, handle, status })

describe("planRetailLineupV3", () => {
  it("creates both catalogs when absent and drafts the legacy retail products", () => {
    const legacy = LEGACY_RETAIL_HANDLES.map((handle) => product(handle))
    const plan = planRetailLineupV3([...legacy, product("custom-product")])

    expect(plan.retailToCreate.map(({ handle }) => handle)).toEqual([
      "ceremonial-matcha", "roasted-hojicha", "ritual-preparation-set", "bamboo-whisk",
    ])
    expect(plan.wholesaleToCreate.map(({ handle }) => handle)).toEqual([
      "mist-matcha-1kg", "dew-matcha-1kg", "grove-matcha-1kg",
      "ridge-matcha-1kg", "summit-matcha-1kg", "ember-hojicha-1kg",
    ])
    expect(plan.legacyToDraft).toEqual(legacy)
  })

  it("keeps existing products and only drafts legacy handles that need it", () => {
    const legacy = product("tin-and-refill", "proposed")
    const plan = planRetailLineupV3([
      product("roasted-hojicha", "draft"),
      product("ember-hojicha-1kg"),
      product("fanjingshan-flight", "draft"),
      legacy,
    ])

    expect(plan.retailToCreate).toHaveLength(3)
    expect(plan.retailToCreate.map(({ handle }) => handle)).not.toContain("roasted-hojicha")
    expect(plan.wholesaleToCreate).toHaveLength(5)
    expect(plan.wholesaleToCreate.map(({ handle }) => handle)).not.toContain("ember-hojicha-1kg")
    expect(plan.legacyToDraft).toEqual([legacy])
  })

  it("plans no changes after the migration", () => {
    expect(planRetailLineupV3([
      ...[...RETAIL_CATALOG_V3, ...WHOLESALE_CATALOG].map(({ handle }) => product(handle)),
      ...LEGACY_RETAIL_HANDLES.map((handle) => product(handle, "draft")),
    ])).toEqual({ retailToCreate: [], wholesaleToCreate: [], legacyToDraft: [] })
  })
})

describe("planMissingVariants", () => {
  const teas = RETAIL_CATALOG_V3.slice(0, 2)
  const existing = (
    handle: string,
    skus: string[],
    values = ["30g Refillable Tin"],
  ) => ({
    id: `prod_${handle}`,
    handle,
    options: [{ id: `opt_${handle}`, title: "Format", values: values.map((value) => ({ value })) }],
    variants: skus.map((sku) => ({ sku })),
  })
  const launched = [
    existing("ceremonial-matcha", ["GR-CM-T30"]),
    existing("roasted-hojicha", ["GR-HJ-T30"]),
  ]

  it("adds the refill format and its option value to teas launched with only the tin", () => {
    const plans = planMissingVariants(teas, launched)

    expect(plans.map(({ productId, optionId, optionValuesToAdd, variants }) => ({
      productId, optionId, optionValuesToAdd, skus: variants.map(({ sku }) => sku),
    }))).toEqual([
      {
        productId: "prod_ceremonial-matcha",
        optionId: "opt_ceremonial-matcha",
        optionValuesToAdd: ["30g Refill"],
        skus: ["GR-CM-R30"],
      },
      {
        productId: "prod_roasted-hojicha",
        optionId: "opt_roasted-hojicha",
        optionValuesToAdd: ["30g Refill"],
        skus: ["GR-HJ-R30"],
      },
    ])
  })

  it("plans nothing once every variant exists", () => {
    const complete = teas.map(({ handle, variants }) => existing(
      handle, variants.map(({ sku }) => sku), variants.map(({ title }) => title),
    ))
    expect(planMissingVariants(teas, complete)).toEqual([])
  })

  it("never re-creates the retired 12 Sticks format on a tea that no longer has it", () => {
    const plans = planMissingVariants(teas, launched)
    expect(plans.flatMap(({ variants }) => variants.map(({ sku }) => sku))).not.toContain("GR-CM-S12")
    expect(plans.flatMap(({ optionValuesToAdd }) => optionValuesToAdd)).not.toContain("12 Sticks")
  })

  it("doesn't link the option value twice when an earlier run stopped before the variant", () => {
    const [matcha] = planMissingVariants(teas, [existing(
      "ceremonial-matcha", ["GR-CM-T30"], ["30g Refillable Tin", "30g Refill"],
    )])
    expect(matcha.optionValuesToAdd).toEqual([])
    expect(matcha.variants.map(({ sku }) => sku)).toEqual(["GR-CM-R30"])
  })

  it("leaves products that don't exist yet to product creation", () => {
    expect(planMissingVariants(RETAIL_CATALOG_V3, [])).toEqual([])
  })

  it("fails when the product has no matching option", () => {
    const withoutOption = { ...launched[0], options: [] }
    expect(() => planMissingVariants(teas, [withoutOption])).toThrow("GR-CM-R30")
  })
})

describe("planWholesalePrices", () => {
  const variants = new Map(WHOLESALE_CATALOG.map(({ variants: [{ sku }] }) => [
    sku, { id: sku, priceSetId: `ps_${sku}` },
  ]))

  it("adds just the missing unrestricted currency prices", () => {
    const prices = planWholesalePrices(variants, [
      { price_set_id: "ps_GR-M01-1KG", currency_code: "usd" },
      { price_set_id: "ps_GR-M01-1KG", currency_code: "cad", min_quantity: 10 },
      { price_set_id: "ps_GR-M02-1KG", currency_code: "usd", price_rules: [{ id: "rule" }] },
    ])
    expect(prices).toHaveLength(11)
    expect(prices.filter(({ variant_id }) => variant_id === "GR-M01-1KG")).toEqual([
      { variant_id: "GR-M01-1KG", currency_code: "cad", amount: 160 },
    ])
    expect(prices).toContainEqual({ variant_id: "GR-M02-1KG", currency_code: "usd", amount: 149 })
  })

  it("plans no prices once both currencies are already present for each variant", () => {
    const listed = planWholesalePrices(variants, []).map(({ variant_id, currency_code }) => ({
      price_set_id: variants.get(variant_id)!.priceSetId,
      currency_code,
    }))
    expect(planWholesalePrices(variants, listed)).toEqual([])
  })

  it("does not add a price back once a ladder has capped it", () => {
    const listed = planWholesalePrices(variants, []).map(({ variant_id, currency_code }) => ({
      price_set_id: variants.get(variant_id)!.priceSetId,
      currency_code,
      min_quantity: 1,
      max_quantity: 4,
    }))
    expect(planWholesalePrices(variants, listed)).toEqual([])
  })

  it("fails if an expected variant or price set is missing", () => {
    expect(() => planWholesalePrices(new Map(), [])).toThrow("GR-M01-1KG")
  })
})

describe("planTrioRuleUpdates", () => {
  const tins = ["matcha-tin", "hojicha-tin"]
  const variantRule = (id: string, values: string[]) => ({
    id, attribute: "items.variant_id", operator: "in", values: values.map((value) => ({ value })),
  })

  it("retargets both variant rules and preserves unrelated rules", () => {
    expect(planTrioRuleUpdates(
      [variantRule("buy", ["old-tin"]), { id: "other", attribute: "items.product.id", values: [] }],
      [variantRule("target", ["old-tin"])],
      tins,
    )).toEqual([
      { id: "buy", operator: "in", values: tins },
      { id: "target", operator: "in", values: tins },
    ])
  })

  it("leaves matching rules alone regardless of value order", () => {
    expect(planTrioRuleUpdates(
      [variantRule("buy", [...tins].reverse())], [variantRule("target", tins)], tins,
    )).toEqual([])
  })

  it("rejects ambiguous variant rules", () => {
    expect(() => planTrioRuleUpdates([], [variantRule("target", tins)], tins))
      .toThrow("TRIO must have one variant rule each")
  })
})

describe("categoryIdsFor", () => {
  const categories = [
    { id: "cat_matcha", handle: "matcha" },
    { id: "cat_hojicha", handle: "hojicha" },
    { id: "cat_teaware", handle: "teaware" },
    { id: "cat_sets", handle: "sets" },
  ]

  it("keeps the v2 category pages listing the retail line-up", () => {
    expect(categoryIdsFor("ceremonial-matcha", categories)).toEqual(["cat_matcha"])
    expect(categoryIdsFor("roasted-hojicha", categories)).toEqual(["cat_hojicha"])
    expect(categoryIdsFor("ritual-preparation-set", categories)).toEqual(["cat_teaware", "cat_sets"])
    expect(categoryIdsFor("bamboo-whisk", categories)).toEqual(["cat_teaware"])
  })

  it("files the wholesale 1 kg bags under matcha and hojicha", () => {
    for (const { handle } of WHOLESALE_CATALOG) {
      const expected = handle === "ember-hojicha-1kg" ? ["cat_hojicha"] : ["cat_matcha"]
      expect(categoryIdsFor(handle, categories)).toEqual(expected)
    }
  })

  it("skips categories that don't exist and products without a mapping", () => {
    expect(categoryIdsFor("ceremonial-matcha", [])).toEqual([])
    expect(categoryIdsFor("custom-product", categories)).toEqual([])
  })
})

describe("tea packshots", () => {
  const teas = RETAIL_CATALOG_V3.filter(({ handle }) =>
    ["ceremonial-matcha", "roasted-hojicha"].includes(handle),
  )

  it("leads with the cut-out, uses the tin thumbnail and names a packshot background", () => {
    expect(teas).toHaveLength(2)
    for (const tea of teas) {
      expect(tea.images?.[0]).toMatch(/\/images\/products\/guirui-tin-and-refill-cutout\.webp$/)
      expect(tea.images).toHaveLength(1)
      expect(tea.thumbnail).toMatch(/\/images\/products\/guirui-tin-cutout\.webp$/)
      expect(tea.metadata.packshot_background).toMatch(/^\/images\/guirui\/.+\.webp$/)
      expect(tea.metadata).not.toHaveProperty("image_note")
    }
    expect(teas.map((tea) => tea.metadata.packshot_background)).toEqual([
      "/images/guirui/white-camellia.webp",
      "/images/guirui/red-camellias.webp",
    ])
    expect(teas.map((tea) => tea.metadata.hover_image)).toEqual([
      "/images/guirui/matcha-powder-spoon.webp",
      "/images/guirui/hojicha-powder-spoon.webp",
    ])
  })

  it("describes each format's packaging on its own variant", () => {
    for (const tea of teas) {
      const [tin, refill] = tea.variants.map(({ metadata }) => metadata?.packaging)
      expect(tin).toContain("stainless steel")
      expect(refill).toContain("refill")
      expect(tea.metadata).not.toHaveProperty("packaging")
    }
  })

  it("offers each tea as a tin and a 30g refill, with no sticks", () => {
    expect(teas.map(({ variants }) => variants.map(({ title }) => title))).toEqual([
      ["Refillable Tin + 30g Refill", "30g Refill"],
      ["Refillable Tin + 30g Refill", "30g Refill"],
    ])
    const catalogText = JSON.stringify(RETAIL_CATALOG_V3)
    expect(catalogText).not.toMatch(/stick|S12/i)
    const refills = teas.map(({ variants }) => variants[1])
    expect(refills.map(({ sku }) => sku)).toEqual(REFILL_SKUS)
    expect(refills.map(({ prices }) => prices)).toEqual([
      { usd: 28, cad: 35 },
      { usd: 18, cad: 25 },
    ])
    for (const refill of refills) {
      expect(refill.weight).toBe(55)
      expect(refill.metadata).toMatchObject({ net_grams: 30, servings: 15, format: "refill" })
      expect(refill.metadata?.packaging).toContain("refill")
      expect(refill.images?.[0]).toMatch(/guirui-tin-and-refill-cutout\.webp$/)
      expect(refill.thumbnail).toBe(refill.images?.[0])
    }
  })

  it("prices each format at the owner's retail prices", () => {
    expect(Object.fromEntries(RETAIL_TEA_PRICES)).toEqual({
      "GR-CM-T30": { usd: 38, cad: 45 },
      "GR-CM-R30": { usd: 28, cad: 35 },
      "GR-HJ-T30": { usd: 22, cad: 30 },
      "GR-HJ-R30": { usd: 18, cad: 25 },
    })
  })

  it("uses the catalog thumbnail when present and falls back to the first image", () => {
    const [matcha] = teas
    expect(productInput(matcha, "sc", "sp").thumbnail).toBe(matcha.thumbnail)
    const { thumbnail: _omit, ...withoutThumbnail } = matcha
    expect(productInput(withoutThumbnail, "sc", "sp").thumbnail).toBe(matcha.images?.[0])
  })
})

describe("wholesale catalog details", () => {
  it("gives every bag its own cut-out, a description and label facts", () => {
    for (const { handle, images, description, metadata, variants } of WHOLESALE_CATALOG) {
      expect(images).toHaveLength(1)
      expect(images[0]).toMatch(new RegExp(`/images/products/${handle}-cutout\\.webp$`))
      expect(description.split("\n\n")).toHaveLength(2)
      expect(metadata).not.toHaveProperty("packshot_background")
      expect(metadata.origin).toContain("Guizhou")
      expect(variants[0].metadata).toMatchObject({ net_grams: 1000, servings: 500 })
    }
  })

  it("states the owner's harvest and particle size per grade, and none for hojicha", () => {
    expect(WHOLESALE_CATALOG.map(({ metadata }) => [metadata.harvest, metadata.milling])).toEqual([
      ["First or second harvest", "15–25 µm"],
      ["First or second harvest", "10–15 µm"],
      ["First harvest", "10–15 µm"],
      ["First harvest", "5–10 µm"],
      ["First harvest", "5–10 µm"],
      [undefined, "Finely milled by machine"],
    ])
    const [matcha, hojicha] = RETAIL_CATALOG_V3
    expect(matcha.metadata).toMatchObject({ harvest: "First harvest", milling: "10–15 µm" })
    expect(hojicha.metadata).not.toHaveProperty("harvest")
  })

  it("keeps to the brand claims policy", () => {
    const copy = WHOLESALE_CATALOG.map(({ description, metadata }) =>
      `${description} ${JSON.stringify(metadata)}`).join(" ")
    expect(copy).not.toMatch(/organic|stone|tested|pesticide|heavy.metal|detox|health|uji|japan|mesh|caffeine/i)
  })
})

describe("planVariantImages", () => {
  const images = [
    { id: "img_tin", url: "tin.webp", variants: [{ id: "tin" }] },
    { id: "img_refill", url: "refill.webp", variants: [] },
    { id: "img_bowl", url: "bowl.webp" },
  ]

  it("links only the variant's own images that aren't linked yet", () => {
    expect(planVariantImages("refill", ["refill.webp"], images)).toEqual(["img_refill"])
    expect(planVariantImages("tin", ["tin.webp"], images)).toEqual([])
  })

  it("gives each tea format its own cut-out from the product's images", () => {
    for (const { images: productImages = [], variants } of RETAIL_CATALOG_V3.slice(0, 2)) {
      const [tin, refill] = variants.map((variant) => variant.images ?? [])
      expect(tin).toHaveLength(1)
      expect(refill).toEqual(tin)
      expect(productImages).toEqual(tin)
    }
  })
})
