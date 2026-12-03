import {
  GRADES,
  GRAMS_PER_SERVING,
  RITUAL_STARTER,
  WHISK_BOWL_SET,
  STOREFRONT_URL,
} from "./guirui-catalog"

export type CatalogPrices = { usd: number; cad: number }

export type CatalogProduct = {
  handle: string
  title: string
  subtitle: string
  description?: string
  images?: string[]
  thumbnail?: string
  metadata: Record<string, unknown>
  optionTitle: string
  variants: {
    title: string
    sku: string
    weight: number
    prices: CatalogPrices
    metadata?: Record<string, unknown>
    /** Product images shown only for this variant; the rest are shared. */
    images?: string[]
    /** Shown for this variant in the cart and on orders. */
    thumbnail?: string
  }[]
}

export const LEGACY_RETAIL_HANDLES = [
  "01-mist-matcha",
  "02-dew-matcha",
  "03-grove-matcha",
  "04-ridge-matcha",
  "05-summit-matcha",
  "06-ember-hojicha",
  "fanjingshan-flight",
  "whisk-and-bowl-set",
  "ritual-starter",
  "tin-and-refill",
]

export const TRIO_TIN_SKUS = ["GR-CM-T30", "GR-HJ-T30"]
/** Standalone refill cartridges for people who already own the tin. */
export const REFILL_SKUS = ["GR-CM-R30", "GR-HJ-R30"]

const TIN_PACKAGING =
  "A brushed stainless steel tin with a replaceable sealed aluminium refill, shipped in a square protective box."
const STICKS_PACKAGING =
  "12 single-serve sticks of 2 g each, in matte white kraft paper with an aluminium-foil lining."
const REFILL_PACKAGING =
  "The sealed aluminium refill from the Refillable Tin + 30g Refill, in a small box. Fits the Guirui tin; the tin is not included."
const imageNote = "Product photos are placeholders."

export const RITUAL_SET_SKU = "GR-SET-RP"
export const RITUAL_SET_PRICES = { usd: 79, cad: 109 } satisfies CatalogPrices

export const RITUAL_SET_COPY = {
  subtitle: "Four tools for preparing matcha",
  description: "A pouring chawan, bamboo whisk, ceramic whisk stand, and bamboo spoon for preparing matcha.",
  metadata: {
    contents: [
      "Matcha bowl (chawan)",
      "Bamboo whisk (chasen)",
      "Ceramic whisk stand",
      "Bamboo spoon (chashaku)",
    ],
    care: "Hand wash the bowl, stand, and spoon. Rinse the whisk with warm water and let it air dry on the stand.",
  },
}
const TIN_AND_REFILL_CUTOUT = `${STOREFRONT_URL}/images/products/guirui-tin-and-refill-cutout.webp`
const STICKS_CUTOUT = `${STOREFRONT_URL}/images/products/guirui-sticks-cutout.webp`
const TIN_CUTOUT_THUMBNAIL = `${STOREFRONT_URL}/images/products/guirui-tin-cutout.webp`

function teaProduct(
  product: Pick<CatalogProduct, "handle" | "title" | "subtitle"> & {
    description: string
    packshotBackground: string
    /** Shown on product cards while the pointer is over them. */
    hoverImage: string
    /** Owner-confirmed leaf and milling facts, shown under Details. */
    facts?: { sourcing: string; harvest: string; milling: string }
  },
  legacyHandle: string,
  [tinSku, sticksSku, refillSku]: [string, string, string],
  [tinPrices, sticksPrices, refillPrices]: [CatalogPrices, CatalogPrices, CatalogPrices],
): CatalogProduct {
  const grade = GRADES.find((entry) => entry.handle === legacyHandle)!
  const { packshotBackground, hoverImage, facts, ...catalogProduct } = product
  return {
    ...catalogProduct,
    description: product.description,
    // One cut-out per format, set over the packshot background, and nothing else.
    images: [TIN_AND_REFILL_CUTOUT, STICKS_CUTOUT],
    thumbnail: TIN_CUTOUT_THUMBNAIL,
    metadata: {
      kind: grade.kind,
      use: legacyHandle === "03-grove-matcha" ? ["usucha", "latte"] : grade.use,
      tasting_notes: grade.tastingNotes,
      taste: grade.taste,
      origin: "Fanjing Mountain, Tongren, Guizhou, China",
      grams_per_serving: GRAMS_PER_SERVING,
      contents: [
        "Refillable Tin + 30g Refill: steel tin with 30 g of tea powder in a replaceable sealed aluminium refill",
        "12 Sticks: 12 single-serve sticks with 2 g of tea powder each",
      ],
      ...facts,
      packshot_background: packshotBackground,
      hover_image: hoverImage,
    },
    optionTitle: "Format",
    variants: [
      // Estimated packaged shipping weights, in grams.
      {
        title: "Refillable Tin + 30g Refill",
        sku: tinSku,
        weight: 120,
        prices: tinPrices,
        metadata: { net_grams: 30, servings: 15, format: "tin", packaging: TIN_PACKAGING },
        images: [TIN_AND_REFILL_CUTOUT],
      },
      {
        title: "12 Sticks",
        sku: sticksSku,
        weight: 60,
        prices: sticksPrices,
        metadata: { net_grams: 24, servings: 12, format: "sticks", packaging: STICKS_PACKAGING },
        images: [STICKS_CUTOUT],
        thumbnail: STICKS_CUTOUT,
      },
      {
        title: "30g Refill",
        sku: refillSku,
        weight: 55,
        prices: refillPrices,
        metadata: { net_grams: 30, servings: 15, format: "refill", packaging: REFILL_PACKAGING },
        // The tin-and-refill cut-out stands in until the refill has its own photo.
        images: [TIN_AND_REFILL_CUTOUT],
        thumbnail: TIN_AND_REFILL_CUTOUT,
      },
    ],
  }
}

export const RETAIL_CATALOG_V3: CatalogProduct[] = [
  teaProduct(
    {
      handle: "ceremonial-matcha",
      title: "Ceremonial Matcha",
      subtitle: "Ceremonial grade",
      description:
        "First-harvest matcha from a single cultivar, creamy and rounded with a long, sweet finish. Whisk with water for a frothy bowl of usucha.",
      packshotBackground: "/images/guirui/white-camellia.webp",
      hoverImage: "/images/guirui/matcha-powder-spoon.webp",
      facts: {
        sourcing: "Single origin, single cultivar",
        harvest: "First harvest",
        milling: "Machine-milled to 10–15 µm",
      },
    },
    "03-grove-matcha",
    [TRIO_TIN_SKUS[0], "GR-CM-S12", REFILL_SKUS[0]],
    // Owner-approved 2026-12-02.
    [{ usd: 38, cad: 52 }, { usd: 30, cad: 42 }, { usd: 28, cad: 39 }],
  ),
  teaProduct(
    {
      handle: "roasted-hojicha",
      title: "Roasted Hojicha",
      subtitle: "Roasted green tea powder",
      description: "Slow-roasted green tea with a toasty, caramel-sweet finish.",
      packshotBackground: "/images/guirui/red-camellias.webp",
      hoverImage: "/images/guirui/hojicha-powder-spoon.webp",
    },
    "06-ember-hojicha",
    [TRIO_TIN_SKUS[1], "GR-HJ-S12", REFILL_SKUS[1]],
    // The refill price is proposed; the owner confirms it before release.
    [{ usd: 22, cad: 30 }, { usd: 18, cad: 25 }, { usd: 18, cad: 25 }],
  ),
  {
    handle: "ritual-preparation-set",
    title: "Ritual Preparation Set",
    ...RITUAL_SET_COPY,
    // Photos of the previous teaware sets stand in until the new gallery is applied.
    images: [WHISK_BOWL_SET.images[0], RITUAL_STARTER.images[4], WHISK_BOWL_SET.images[3]],
    metadata: {
      kind: "teaware",
      ...RITUAL_SET_COPY.metadata,
      image_note: imageNote,
    },
    optionTitle: "Default",
    variants: [
      // Estimated packaged shipping weight, in grams.
      { title: "Set", sku: RITUAL_SET_SKU, weight: 900, prices: RITUAL_SET_PRICES },
    ],
  },
  {
    handle: "bamboo-whisk",
    title: "Bamboo Whisk",
    subtitle: "Replacement chasen",
    description: "A hand-cut bamboo whisk for a fine, even foam. Replace it when the tines start to break.",
    // The existing whisk-and-bowl photos stand in for the standalone whisk.
    images: [WHISK_BOWL_SET.images[2]],
    metadata: {
      kind: "teaware",
      contents: ["Bamboo whisk (chasen)"],
      care: "Rinse the whisk with warm water and let it air dry on a whisk stand.",
      image_note: imageNote,
    },
    optionTitle: "Default",
    variants: [
      // Estimated packaged shipping weight, in grams.
      { title: "Whisk", sku: "GR-WHISK", weight: 80, prices: { usd: 24, cad: 33 } },
    ],
  },
]

/** Catalog USD/CAD price of every retail tea variant, by SKU. */
export const RETAIL_TEA_PRICES: ReadonlyMap<string, CatalogPrices> = new Map(
  RETAIL_CATALOG_V3
    .filter(({ metadata }) => metadata.kind === "matcha" || metadata.kind === "hojicha")
    .flatMap(({ variants }) => variants.map(({ sku, prices }) => [sku, prices] as const)),
)
