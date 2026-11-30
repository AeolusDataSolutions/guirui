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

const packaging =
  "The 30g refillable tin is brushed aluminium with a replaceable sealed inner cartridge and ships in a square protective box. The 12 single-serve sticks hold 2 g each and use matte white kraft paper with an aluminium-foil lining."
const imageNote = "Product photos are placeholders."
const TIN_AND_REFILL_CUTOUT = `${STOREFRONT_URL}/images/products/guirui-tin-and-refill-cutout.webp`
const STICKS_CUTOUT = `${STOREFRONT_URL}/images/products/guirui-sticks-cutout.webp`
const TIN_CUTOUT_THUMBNAIL = `${STOREFRONT_URL}/images/products/guirui-tin-cutout.webp`

function teaProduct(
  product: Pick<CatalogProduct, "handle" | "title" | "subtitle"> & {
    description: string
    images: string[]
    packshotBackground: string
    /** Owner-confirmed leaf and milling facts, shown under Details. */
    facts?: { sourcing: string; harvest: string; milling: string }
  },
  legacyHandle: string,
  [tinSku, sticksSku]: [string, string],
  [tinPrices, sticksPrices]: [CatalogPrices, CatalogPrices],
): CatalogProduct {
  const grade = GRADES.find((entry) => entry.handle === legacyHandle)!
  const { packshotBackground, facts, ...catalogProduct } = product
  return {
    ...catalogProduct,
    description: product.description,
    thumbnail: TIN_CUTOUT_THUMBNAIL,
    metadata: {
      kind: grade.kind,
      use: legacyHandle === "03-grove-matcha" ? ["usucha", "latte"] : grade.use,
      tasting_notes: grade.tastingNotes,
      taste: grade.taste,
      origin: "Fanjing Mountain, Tongren, Guizhou, China",
      grams_per_serving: GRAMS_PER_SERVING,
      packaging,
      contents: [
        "30g Refillable Tin: 30 g of tea powder in a replaceable sealed cartridge",
        "12 Sticks: 12 single-serve sticks with 2 g of tea powder each",
      ],
      ...facts,
      packshot_background: packshotBackground,
    },
    optionTitle: "Format",
    variants: [
      // Estimated packaged shipping weights, in grams.
      {
        title: "30g Refillable Tin",
        sku: tinSku,
        weight: 120,
        prices: tinPrices,
        metadata: { net_grams: 30, servings: 15, format: "tin" },
        images: [TIN_AND_REFILL_CUTOUT],
      },
      {
        title: "12 Sticks",
        sku: sticksSku,
        weight: 60,
        prices: sticksPrices,
        metadata: { net_grams: 24, servings: 12, format: "sticks" },
        images: [STICKS_CUTOUT],
        thumbnail: STICKS_CUTOUT,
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
      // Cut-outs first (composited over the packshot background), then the bowl photo.
      images: [TIN_AND_REFILL_CUTOUT, STICKS_CUTOUT, WHISK_BOWL_SET.images[1]],
      packshotBackground: "/images/guirui/tea-rows-in-mist.webp",
      facts: {
        sourcing: "Single origin, single cultivar",
        harvest: "First harvest",
        milling: "Machine-milled to 10–15 µm",
      },
    },
    "03-grove-matcha",
    [TRIO_TIN_SKUS[0], "GR-CM-S12"],
    [{ usd: 32, cad: 44 }, { usd: 26, cad: 36 }],
  ),
  teaProduct(
    {
      handle: "roasted-hojicha",
      title: "Roasted Hojicha",
      subtitle: "Roasted green tea powder",
      description:
        "Slow-roasted green tea with a toasty, caramel-sweet finish. Try it in an evening latte.",
      // Cut-outs first, then the photo that shows the tea without its label.
      images: [
        TIN_AND_REFILL_CUTOUT,
        STICKS_CUTOUT,
        `${STOREFRONT_URL}/images/products/06-ember-hojicha-tin-5.webp`,
      ],
      packshotBackground: "/images/guirui/harvest-leaves-in-hand.webp",
    },
    "06-ember-hojicha",
    [TRIO_TIN_SKUS[1], "GR-HJ-S12"],
    [{ usd: 22, cad: 30 }, { usd: 18, cad: 25 }],
  ),
  {
    handle: "ritual-preparation-set",
    title: "Ritual Preparation Set",
    subtitle: "Five pieces for whisking a bowl of tea",
    description:
      "Everything you need to sift, measure and whisk a bowl of tea: a bowl, bamboo whisk, whisk stand, bamboo spoon and tea strainer.",
    // Photos of the previous teaware sets stand in for the five-piece set.
    images: [WHISK_BOWL_SET.images[0], RITUAL_STARTER.images[4], WHISK_BOWL_SET.images[3]],
    metadata: {
      kind: "teaware",
      contents: [
        "Matcha bowl (chawan)",
        "Bamboo whisk (chasen)",
        "Whisk stand",
        "Bamboo spoon (chashaku)",
        "Tea strainer",
      ],
      care: "Hand wash the bowl, stand, spoon and strainer. Rinse the whisk with warm water and let it air dry on the stand.",
      image_note: imageNote,
    },
    optionTitle: "Default",
    variants: [
      // Estimated packaged shipping weight, in grams.
      { title: "Set", sku: "GR-SET-RP", weight: 900, prices: { usd: 72, cad: 99 } },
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
