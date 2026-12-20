import { GRAMS_PER_SERVING, STOREFRONT_URL } from "./guirui-catalog"
import type { CatalogPrices, CatalogProduct } from "./retail-catalog-v3"
import { WHOLESALE_CATALOG } from "./wholesale-catalog"

const POUCH_GRAMS = 20

/** Kept as "free-sample-box" so existing links and migration lookups stay intact. */
export const SAMPLE_BOX_HANDLE = "free-sample-box"
export const SAMPLE_BOX_SKU = "GR-SAMPLE-BOX"

/** The owner's count on 2026-12-01: about 100 boxes. */
export const SAMPLE_BOX_STOCK = 100

/**
 * Normal wholesale price for the sample box: US$59 / C$83 (~1.407x USD,
 * matching WHOLESALE_CATALOG ratios). Base price matches wholesale since MSRP
 * is not displayed on the wholesale catalog.
 */
export const SAMPLE_BOX_PRICES = {
  base: { usd: 59, cad: 83 },
  wholesale: { usd: 59, cad: 83 },
} as const satisfies { base: CatalogPrices; wholesale: CatalogPrices }

const image = (name: string) => `${STOREFRONT_URL}/images/products/${name}-20g-cutout.webp`
const boxImage = image("sample-box")
const netGrams = POUCH_GRAMS * WHOLESALE_CATALOG.length

/**
 * One box with a 20 g pouch of each wholesale tea, sold as a normal wholesale
 * product. Selected stores can receive a one-time 100%-off coupon.
 */
export const SAMPLE_BOX = {
  handle: SAMPLE_BOX_HANDLE,
  title: "Sample box",
  subtitle: "All six teas, 20 g of each",
  description:
    "Taste every tea before you order a 1 kg bag: 01 Mist, 02 Dew, 03 Grove, 04 Ridge, 05 Summit and 07 Ember.\n\nFor staff to taste. Not for resale.",
  images: [boxImage, ...WHOLESALE_CATALOG.map(({ handle }) => image(handle.replace(/-1kg$/, "")))],
  metadata: {
    label: "For cafés",
    best_for: "Staff tastings",
    ingredients: "Green tea powder (01 to 05). Roasted green tea powder (07).",
    origin: "Fanjing Mountain, Tongren, Guizhou, China",
    packaging: "Six 20 g foil pouches",
    storage: "Keep sealed in a cool, dry place",
    producer: "Guizhou Gui Rui Agricultural Development Co., Ltd., Tongren, Guizhou",
  },
  optionTitle: "Format",
  variants: [
    {
      title: "Six 20 g pouches",
      sku: SAMPLE_BOX_SKU,
      // Estimated packaged shipping weight, in grams.
      weight: 250,
      prices: SAMPLE_BOX_PRICES.base,
      thumbnail: boxImage,
      metadata: {
        net_grams: netGrams,
        servings: netGrams / GRAMS_PER_SERVING,
        format: "box",
      },
    },
  ],
  wholesalePrices: SAMPLE_BOX_PRICES.wholesale,
} satisfies CatalogProduct & { wholesalePrices: CatalogPrices }
