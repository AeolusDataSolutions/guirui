/**
 * Guirui Matcha catalog definition.
 *
 * Eight sellable products built from 14 physical SKUs, plus two bundle products
 * (inventory kits) that decrement the real tins, pouches and teaware.
 *
 * Prices are in major units (dollars). They are placeholders until landed cost
 * is confirmed. Per-grade tasting data is draft copy: replace it with the
 * farm's own harvest, cultivar and lot data before launch.
 */

export const STOREFRONT_URL =
  process.env.STOREFRONT_URL || "http://localhost:8000"

const image = (file: string) => `${STOREFRONT_URL}/images/products/${file}`

export const FORMAT_TIN = "30g Tin"
export const FORMAT_POUCH = "100g Pouch"

// Lives with the shipping logic now; re-exported so catalog imports keep working.
export { FREE_SHIPPING_THRESHOLD } from "../utils/retail-free-shipping"

/** Grams per serving used to compute servings and price per serving. */
export const GRAMS_PER_SERVING = 2

export type TasteProfile = {
  umami: number
  sweet: number
  astringency: number
  body: number
}

export type GradeDefinition = {
  level: number
  code: string
  name: string
  frName: string
  handle: string
  kind: "matcha" | "hojicha"
  title: string
  subtitle: string
  description: string
  use: string[]
  tastingNotes: string
  taste: TasteProfile
  front: string
  tinPrice: { usd: number; cad: number }
  pouchPrice: { usd: number; cad: number }
}

export const GRADES: GradeDefinition[] = [
  {
    level: 1,
    code: "M01",
    name: "Mist",
    frName: "Brume",
    handle: "01-mist-matcha",
    kind: "matcha",
    title: "01 Mist",
    subtitle: "Latte & kitchen grade",
    description:
      "The first step up the mountain. A bright, robust high-mountain matcha with a bold grassy tea backbone that holds its own against milk, ice and baking. The everyday latte grade.",
    use: ["latte", "baking"],
    tastingNotes: "Fresh spring shoots, bold green leaf, grounded earthy finish",
    taste: { umami: 2, sweet: 2, astringency: 4, body: 4 },
    front: "01-mist-front.png",
    tinPrice: { usd: 22, cad: 30 },
    pouchPrice: { usd: 55, cad: 76 },
  },
  {
    level: 2,
    code: "M02",
    name: "Dew",
    frName: "Rosée",
    handle: "02-dew-matcha",
    kind: "matcha",
    title: "02 Dew",
    subtitle: "Premium latte & first bowl",
    description:
      "Fresh, grassy and cleanly structured—a true green-tea-forward matcha that comes through milk and ice while drinking smoothly on its own.",
    use: ["latte", "usucha"],
    tastingNotes: "Fresh spring shoots, bright green leaf, clean earthy finish",
    taste: { umami: 3, sweet: 3, astringency: 3, body: 3 },
    front: "02-dew-front.png",
    tinPrice: { usd: 26, cad: 36 },
    pouchPrice: { usd: 65, cad: 90 },
  },
  {
    level: 3,
    code: "M03",
    name: "Grove",
    frName: "Bosquet",
    handle: "03-grove-matcha",
    kind: "matcha",
    title: "03 Grove",
    subtitle: "Daily ceremonial",
    description:
      "First-harvest, single-cultivar matcha from Fanjing Mountain. Vibrant, grassy and grounded with a clean earthiness that stays close to the raw high-mountain green tea leaf.",
    use: ["usucha"],
    tastingNotes: "Fresh spring shoots, grounded earth, crisp high-mountain green tea, clean finish",
    taste: { umami: 4, sweet: 3, astringency: 2, body: 3 },
    front: "03-grove-front.png",
    tinPrice: { usd: 30, cad: 41 },
    pouchPrice: { usd: 75, cad: 104 },
  },
  {
    level: 4,
    code: "M04",
    name: "Ridge",
    frName: "Crête",
    handle: "04-ridge-matcha",
    kind: "matcha",
    title: "04 Ridge",
    subtitle: "Premium ceremonial",
    description:
      "Picked from the youngest spring shoots. Expressive high-mountain green tea—layered with fresh spring shoots, warm earth and a smooth, rounded body for straight whisked bowls.",
    use: ["usucha", "koicha"],
    tastingNotes: "Young spring shoots, warm earth, smooth high-mountain green tea",
    taste: { umami: 4, sweet: 4, astringency: 2, body: 4 },
    front: "04-ridge-front.png",
    tinPrice: { usd: 36, cad: 50 },
    pouchPrice: { usd: 90, cad: 124 },
  },
  {
    level: 5,
    code: "M05",
    name: "Summit",
    frName: "Sommet",
    handle: "05-summit-matcha",
    kind: "matcha",
    title: "05 Summit",
    subtitle: "Reserve ceremonial",
    description:
      "The top of the mountain. Our smallest, earliest pick: concentrated, deeply aromatic high-mountain green tea with fine earthiness, natural sweetness and a long, clear finish.",
    use: ["koicha", "usucha"],
    tastingNotes: "Early spring shoots, fine earth, natural sweetness, long green-tea finish",
    taste: { umami: 5, sweet: 5, astringency: 1, body: 5 },
    front: "05-summit-front.png",
    tinPrice: { usd: 48, cad: 66 },
    pouchPrice: { usd: 120, cad: 166 },
  },
  {
    level: 6,
    code: "H06",
    name: "Ember",
    frName: "Braise",
    handle: "06-ember-hojicha",
    kind: "hojicha",
    title: "06 Ember",
    subtitle: "Light-roast hojicha powder",
    description:
      "High-mountain green tea from Fanjing Mountain, lightly roasted to a bright golden-green hue. Gentle heat brings warm toasted-grain notes and a smooth, low-caffeine cup while preserving the lively character of the green tea leaf.",
    use: ["latte", "baking"],
    tastingNotes: "Lightly toasted grain, warm sweetgrass, bright green tea, gentle nutty finish",
    taste: { umami: 1, sweet: 4, astringency: 1, body: 3 },
    front: "06-ember-front.png",
    tinPrice: { usd: 20, cad: 28 },
    pouchPrice: { usd: 50, cad: 69 },
  },
]

export const SHARED_BACK_IMAGE = image("matcha-shared-back.png")

export const gradeTinImages = (grade: GradeDefinition) => [
  image(`${grade.handle}-tin-1.webp`),
  image(`${grade.handle}-tin-2.webp`),
  image(`${grade.handle}-tin-3.webp`),
  image(`${grade.handle}-tin-4.webp`),
  image(`${grade.handle}-tin-5.webp`),
]

export const gradePouchImages = (grade: GradeDefinition) => [
  image(`${grade.handle}-pouch-1.webp`),
  image(`${grade.handle}-pouch-2.webp`),
  image(`${grade.handle}-pouch-3.webp`),
  image(`${grade.handle}-pouch-4.webp`),
  image(`${grade.handle}-pouch-5.webp`),
]

export const gradeImages = (grade: GradeDefinition) => [
  ...gradeTinImages(grade),
  ...gradePouchImages(grade),
]

export const FLIGHT = {
  handle: "fanjingshan-flight",
  sku: "GR-FLIGHT-6X20",
  title: "The Fanjingshan Flight",
  subtitle: "All six grades · 6 × 20g pouches",
  description:
    "Taste the whole mountain. One 20g pouch of every grade, from 01 Mist to 05 Summit plus 06 Ember hojicha, boxed together. The fastest way to find your grade, and the way cafés start working with us. The full price is credited back on your next order.",
  price: { usd: 42, cad: 58 },
  images: [
    image("flight-box-1.webp"),
    image("flight-box-2.webp"),
    image("flight-box-3.webp"),
    image("flight-box-4.webp"),
    image("flight-box-5.webp"),
  ],
  weightGrams: 120,
}

export const WHISK_BOWL_SET = {
  handle: "whisk-and-bowl-set",
  sku: "GR-SET-WB",
  title: "Whisk & Bowl Set",
  subtitle: "Stoneware chawan · 100-prong bamboo chasen",
  description:
    "Everything you need to whisk a proper bowl. A hand-thrown stoneware chawan with a wide, flat base, and a 100-prong bamboo chasen that turns matcha and water into a fine, even foam in about 20 seconds.",
  price: { usd: 58, cad: 80 },
  images: [
    image("whisk-and-bowl-1.webp"),
    image("whisk-and-bowl-2.webp"),
    image("whisk-and-bowl-3.webp"),
    image("whisk-and-bowl-4.webp"),
    image("whisk-and-bowl-5.webp"),
  ],
  weightGrams: 450,
}

export const RITUAL_STARTER = {
  handle: "ritual-starter",
  sku: "GR-KIT-RS",
  title: "The Ritual Starter",
  subtitle: "30g ceremonial tin · Stoneware chawan · Bamboo chasen & scoop",
  images: [
    image("ritual-starter-1.webp"),
    image("ritual-starter-2.webp"),
    image("ritual-starter-3.webp"),
    image("ritual-starter-4.webp"),
    image("ritual-starter-5.webp"),
  ],
}

/** Bundles are discounted ~10% against the sum of their components. */
export const BUNDLE_DISCOUNT = 0.1

export const sku = (grade: GradeDefinition, format: string) =>
  `GR-${grade.code}-${format === FORMAT_TIN ? "T30" : "P100"}`

export const bundlePrice = (a: number, b: number) =>
  Math.round((a + b) * (1 - BUNDLE_DISCOUNT))
