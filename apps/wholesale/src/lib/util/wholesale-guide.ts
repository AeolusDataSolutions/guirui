export const BAG_NET_GRAMS = 1000
export const SAMPLE_POUCH_GRAMS = 20
export const SAMPLE_TEA_COUNT = 6
export const SAMPLE_TOTAL_GRAMS = SAMPLE_POUCH_GRAMS * SAMPLE_TEA_COUNT

export function drinksPerBag(
  doseGrams: number,
  bagGrams: number = BAG_NET_GRAMS
): number {
  if (
    !Number.isFinite(doseGrams) ||
    !Number.isFinite(bagGrams) ||
    doseGrams <= 0 ||
    bagGrams <= 0
  ) {
    return 0
  }
  return Math.floor(bagGrams / doseGrams)
}

export type YieldExampleId = "twoGram" | "threeGram" | "fourGram"

export type YieldExample = {
  id: YieldExampleId
  doseGrams: number
  drinks: number
}

export const YIELD_EXAMPLES: readonly YieldExample[] = [
  { id: "twoGram", doseGrams: 2, drinks: drinksPerBag(2) },
  { id: "threeGram", doseGrams: 3, drinks: drinksPerBag(3) },
  { id: "fourGram", doseGrams: 4, drinks: drinksPerBag(4) },
]

export type ComparisonBestForKey =
  | "mistBestFor"
  | "dewBestFor"
  | "groveBestFor"
  | "ridgeBestFor"
  | "summitBestFor"
  | "emberBestFor"

export type ComparisonHarvestKey = "firstOrSecond" | "first" | "notStated"

export type TeaComparisonRow = {
  handle: string
  title: string
  grade: string
  bestForKey: ComparisonBestForKey
  harvestKey: ComparisonHarvestKey
  milling: string
}

export const TEA_COMPARISON_ROWS: readonly TeaComparisonRow[] = [
  {
    handle: "mist-matcha-1kg",
    title: "01 Mist",
    grade: "Culinary",
    bestForKey: "mistBestFor",
    harvestKey: "firstOrSecond",
    milling: "15–25 µm",
  },
  {
    handle: "dew-matcha-1kg",
    title: "02 Dew",
    grade: "Latte",
    bestForKey: "dewBestFor",
    harvestKey: "firstOrSecond",
    milling: "10–15 µm",
  },
  {
    handle: "grove-matcha-1kg",
    title: "03 Grove",
    grade: "Latte",
    bestForKey: "groveBestFor",
    harvestKey: "first",
    milling: "10–15 µm",
  },
  {
    handle: "ridge-matcha-1kg",
    title: "04 Ridge",
    grade: "Ceremonial",
    bestForKey: "ridgeBestFor",
    harvestKey: "first",
    milling: "5–10 µm",
  },
  {
    handle: "summit-matcha-1kg",
    title: "05 Summit",
    grade: "Ceremonial",
    bestForKey: "summitBestFor",
    harvestKey: "first",
    milling: "5–10 µm",
  },
  {
    handle: "ember-hojicha-1kg",
    title: "07 Ember",
    grade: "Light-roast hojicha",
    bestForKey: "emberBestFor",
    harvestKey: "notStated",
    milling: "Finely milled",
  },
]
