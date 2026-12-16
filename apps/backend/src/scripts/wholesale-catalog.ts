import { GRADES, GRAMS_PER_SERVING, STOREFRONT_URL } from "./guirui-catalog"
import type { CatalogPrices, CatalogProduct } from "./retail-catalog-v3"

const NET_GRAMS = 1000

// Copy follows docs/brand-claims.md: no testing, shading or stone-milling claims.
// Grade, origin, ingredients and storage match the printed 1 kg label. Sourcing,
// harvest and particle size are the owner's (2026-11-30).
const GARDEN_PARAGRAPH =
  "Grown in a family-owned tea garden on Fanjing Mountain in Guizhou, China, where the leaves are hand-picked and finely milled into powder. Packed in 1 kg bags for cafés, bakeries and kitchens."

const SHARED_SPECIFICATIONS = {
  origin: "Fanjing Mountain, Tongren, Guizhou, China",
  packaging: "1 kg foil bag",
  storage: "Keep sealed in a cool, dry place",
  producer: "Guizhou Gui Rui Agricultural Development Co., Ltd., Tongren, Guizhou",
}

type BagDefinition = {
  handle: string
  title: string
  sku: string
  subtitle: string
  /** Grade printed on the label; the hojicha label carries none. */
  grade?: string
  bestFor: string
  /** Grade whose published tasting notes this powder shares. */
  notesFrom: string
  introduction: string
  /** Matcha only: the owner hasn't given harvest or particle size for hojicha. */
  harvest?: "First harvest" | "First or second harvest"
  particleSize?: string
  prices: CatalogPrices
  wholesalePrices: CatalogPrices
}

function bag(definition: BagDefinition) {
  const { handle, title, sku, subtitle, prices, wholesalePrices } = definition
  const kind = handle.endsWith("-hojicha-1kg") ? "hojicha" : "matcha"
  const notes = GRADES.find((entry) => entry.handle === definition.notesFrom)
  if (!notes) {
    throw new Error(`Wholesale catalog: unknown grade ${definition.notesFrom}`)
  }
  return {
    handle,
    title,
    subtitle,
    description: [
      definition.introduction,
      ...(definition.harvest === "First harvest"
        ? ["First harvest, single origin and single cultivar."]
        : definition.harvest ? ["Single origin and single cultivar."] : []),
    ].join(" ") + `\n\n${GARDEN_PARAGRAPH}`,
    images: [`${STOREFRONT_URL}/images/products/${handle}-cutout.webp`],
    metadata: {
      kind,
      label: "For cafés",
      ...(definition.grade ? { grade: definition.grade } : {}),
      best_for: definition.bestFor,
      tasting_notes: notes.tastingNotes,
      ingredients: kind === "hojicha" ? "Lightly roasted green tea powder" : "Green tea powder",
      ...SHARED_SPECIFICATIONS,
      ...(definition.harvest
        ? { sourcing: "Single origin, single cultivar", harvest: definition.harvest }
        : {}),
      milling: definition.particleSize
        ? definition.particleSize
        : "Finely milled by machine",
    },
    optionTitle: "Format",
    variants: [
      {
        title: "1 kg",
        sku,
        // Estimated packaged shipping weight, in grams.
        weight: 1050,
        prices,
        metadata: {
          net_grams: NET_GRAMS,
          servings: NET_GRAMS / GRAMS_PER_SERVING,
          format: "bag",
        },
      },
    ],
    wholesalePrices,
  } satisfies CatalogProduct & { wholesalePrices: CatalogPrices }
}

export const WHOLESALE_CATALOG = [
  bag({
    handle: "mist-matcha-1kg",
    title: "01 Mist · 1 kg",
    sku: "GR-M01-1KG",
    subtitle: "Baking and kitchen",
    grade: "Culinary",
    bestFor: "Baking, desserts and sauces",
    notesFrom: "01-mist-matcha",
    introduction:
      "A bright, robust high-mountain matcha with a bold grassy tea backbone that holds its own against milk, sugar and the heat of the oven. Our kitchen grade, for cakes, ice cream, sauces and batch recipes.",
    harvest: "First or second harvest",
    particleSize: "15–25 µm",
    prices: { usd: 230, cad: 320 },
    wholesalePrices: { usd: 115, cad: 160 },
  }),
  bag({
    handle: "dew-matcha-1kg",
    title: "02 Dew · 1 kg",
    sku: "GR-M02-1KG",
    subtitle: "Barista blends",
    grade: "Latte",
    bestFor: "Iced and hot lattes, blended drinks",
    notesFrom: "02-dew-matcha",
    introduction:
      "Fresh, grassy and cleanly structured—a green-tea-forward matcha that comes through milk and ice without losing its leaf character. A dependable base for house lattes, iced drinks and barista blends.",
    harvest: "First or second harvest",
    particleSize: "10–15 µm",
    prices: { usd: 298, cad: 420 },
    wholesalePrices: { usd: 149, cad: 210 },
  }),
  bag({
    handle: "grove-matcha-1kg",
    title: "03 Grove · 1 kg",
    sku: "GR-M03-1KG",
    subtitle: "Everyday lattes",
    grade: "Latte",
    bestFor: "Signature lattes",
    notesFrom: "03-grove-matcha",
    introduction:
      "First-harvest single-cultivar matcha with vibrant spring shoots, gentle earthiness and a clean, lingering green-tea finish. Our most refined latte grade, for a menu where matcha is the signature drink.",
    harvest: "First harvest",
    particleSize: "10–15 µm",
    prices: { usd: 390, cad: 550 },
    wholesalePrices: { usd: 195, cad: 275 },
  }),
  bag({
    handle: "ridge-matcha-1kg",
    title: "04 Ridge · 1 kg",
    sku: "GR-M04-1KG",
    subtitle: "Ceremonial",
    grade: "Ceremonial",
    bestFor: "Whisked bowls (usucha and koicha)",
    notesFrom: "04-ridge-matcha",
    introduction:
      "Picked from the youngest spring shoots. Expressive high-mountain green tea—layered with fresh spring shoots, warm earth and a smooth, rounded body for straight whisked bowls.",
    harvest: "First harvest",
    particleSize: "5–10 µm",
    prices: { usd: 478, cad: 670 },
    wholesalePrices: { usd: 239, cad: 335 },
  }),
  bag({
    handle: "summit-matcha-1kg",
    title: "05 Summit · 1 kg",
    sku: "GR-M05-1KG",
    subtitle: "Reserve ceremonial",
    grade: "Ceremonial",
    bestFor: "Thick koicha and tasting menus",
    notesFrom: "05-summit-matcha",
    introduction:
      "Our earliest, smallest spring pick: concentrated, deeply aromatic high-mountain green tea with fine earthiness, natural sweetness and a long, clear finish. For tea bars and tasting menus.",
    harvest: "First harvest",
    particleSize: "5–10 µm",
    prices: { usd: 598, cad: 840 },
    wholesalePrices: { usd: 299, cad: 420 },
  }),
  bag({
    handle: "ember-hojicha-1kg",
    title: "07 Ember · 1 kg",
    sku: "GR-E07-1KG",
    subtitle: "Light-roast hojicha",
    bestFor: "Light-roast hojicha lattes and baking",
    notesFrom: "06-ember-hojicha",
    introduction:
      "Our high-mountain green tea, lightly roasted to keep its bright golden-green color and fresh tea character intact. Smooth and gently toasty with mild nuttiness—distinctive in lattes, ice cream and pastry.",
    // Raised from US$115 / C$160 (owner, 2026-12-02): the tea costs as much as 02 Dew.
    prices: { usd: 278, cad: 390 },
    wholesalePrices: { usd: 139, cad: 195 },
  }),
]
