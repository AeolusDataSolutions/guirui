import Medusa from "@medusajs/js-sdk"
import type { HttpTypes } from "@medusajs/types"

/**
 * Cookie-free Medusa client for the Merchant Center XML feed so Next.js can
 * cache responses cleanly without reading request cookies.
 */
const REVALIDATE_SECONDS = 900
const COUNTRY_CODE_RE = /^[a-z]{2}$/

const client = new Medusa({
  baseUrl:
    process.env.MEDUSA_INTERNAL_BACKEND_URL ||
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
    "http://localhost:9000",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
})

const PRODUCT_FIELDS = [
  "id",
  "handle",
  "title",
  "subtitle",
  "description",
  "thumbnail",
  "*images",
  "+metadata",
  "*variants",
  "*variants.calculated_price",
  "+variants.inventory_quantity",
  "+variants.manage_inventory",
  "+variants.allow_backorder",
  "+variants.weight",
  "+variants.sku",
  "+variants.barcode",
  "+variants.upc",
  "+variants.ean",
  "*variants.images",
  "*variants.options",
].join(",")

export async function loadMerchantFeedProducts(
  countryCode: string
): Promise<{ countryCode: string; products: HttpTypes.StoreProduct[] } | null> {
  const cleanCountry = countryCode.trim().toLowerCase()
  if (!COUNTRY_CODE_RE.test(cleanCountry)) {
    return null
  }

  const { regions } = await client.client.fetch<{
    regions?: HttpTypes.StoreRegion[]
  }>("/store/regions", {
    method: "GET",
    next: { revalidate: REVALIDATE_SECONDS },
  })

  const region = (regions ?? []).find((entry) =>
    entry.countries?.some(
      (country) => country.iso_2?.trim().toLowerCase() === cleanCountry
    )
  )

  if (!region) {
    return null
  }

  const { products } = await client.client.fetch<{
    products?: HttpTypes.StoreProduct[]
  }>("/store/products", {
    method: "GET",
    query: {
      region_id: region.id,
      limit: 50,
      fields: PRODUCT_FIELDS,
    },
    next: { revalidate: REVALIDATE_SECONDS },
  })

  return {
    countryCode: cleanCountry,
    products: products ?? [],
  }
}
