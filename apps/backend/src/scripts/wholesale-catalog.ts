import type { CatalogPrices, CatalogProduct } from "./retail-catalog-v3"

function bag(
  handle: string,
  title: string,
  sku: string,
  subtitle: string,
  prices: CatalogPrices,
  wholesalePrices: CatalogPrices,
) {
  const kind = handle.endsWith("-hojicha-1kg") ? "hojicha" : "matcha"
  return {
    handle,
    title,
    subtitle,
    metadata: { kind, label: "For cafés" },
    optionTitle: "Format",
    variants: [
      {
        title: "1 kg",
        sku,
        // Estimated packaged shipping weight, in grams.
        weight: 1050,
        prices,
        metadata: { net_grams: 1000, format: "bag" },
      },
    ],
    wholesalePrices,
  } satisfies CatalogProduct & { wholesalePrices: CatalogPrices }
}

export const WHOLESALE_CATALOG = [
  bag("mist-matcha-1kg", "01 Mist · 1 kg", "GR-M01-1KG", "Baking and kitchen",
    { usd: 230, cad: 320 }, { usd: 115, cad: 160 }),
  bag("dew-matcha-1kg", "02 Dew · 1 kg", "GR-M02-1KG", "Barista blends",
    { usd: 298, cad: 420 }, { usd: 149, cad: 210 }),
  bag("grove-matcha-1kg", "03 Grove · 1 kg", "GR-M03-1KG", "Everyday lattes",
    { usd: 390, cad: 550 }, { usd: 195, cad: 275 }),
  bag("ridge-matcha-1kg", "04 Ridge · 1 kg", "GR-M04-1KG", "Ceremonial",
    { usd: 478, cad: 670 }, { usd: 239, cad: 335 }),
  bag("summit-matcha-1kg", "05 Summit · 1 kg", "GR-M05-1KG", "Reserve ceremonial",
    { usd: 598, cad: 840 }, { usd: 299, cad: 420 }),
  bag("ember-hojicha-1kg", "07 Ember · 1 kg", "GR-E07-1KG", "Roasted hojicha",
    { usd: 230, cad: 320 }, { usd: 115, cad: 160 }),
]
