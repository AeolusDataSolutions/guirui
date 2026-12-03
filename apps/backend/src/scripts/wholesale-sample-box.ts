import { GRAMS_PER_SERVING, STOREFRONT_URL } from "./guirui-catalog"
import type { CatalogProduct } from "./retail-catalog-v3"
import { WHOLESALE_CATALOG } from "./wholesale-catalog"
import { SAMPLE_KIND } from "../utils/wholesale-samples"

const POUCH_GRAMS = 20

export const SAMPLE_BOX_HANDLE = "free-sample-box"

/** The owner's count on 2026-12-01: about 100 boxes. */
export const SAMPLE_BOX_STOCK = 100

const image = (name: string) => `${STOREFRONT_URL}/images/products/${name}-20g-cutout.webp`
const boxImage = image("sample-box")
const netGrams = POUCH_GRAMS * WHOLESALE_CATALOG.length

/**
 * One box with a 20 g pouch of each wholesale tea, free, one per business. The
 * buyer pays shipping (see wholesale-shipping-policy.ts).
 * Priced at zero for everyone: only approved buyers can put a wholesale product
 * in a cart.
 */
export const SAMPLE_BOX = {
  handle: SAMPLE_BOX_HANDLE,
  title: "Free sample box",
  subtitle: "All six teas, 20 g of each",
  description:
    "Taste every tea before you order a 1 kg bag: 01 Mist, 02 Dew, 03 Grove, 04 Ridge, 05 Summit and 07 Ember.\n\nOne free box per business; you pay shipping. For staff to taste. Not for resale.",
  images: [boxImage, ...WHOLESALE_CATALOG.map(({ handle }) => image(handle.replace(/-1kg$/, "")))],
  metadata: {
    kind: SAMPLE_KIND,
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
      sku: "GR-SAMPLE-BOX",
      // Estimated packaged shipping weight, in grams.
      weight: 250,
      prices: { usd: 0, cad: 0 },
      thumbnail: boxImage,
      metadata: {
        net_grams: netGrams,
        servings: netGrams / GRAMS_PER_SERVING,
        format: "box",
      },
    },
  ],
} satisfies CatalogProduct
