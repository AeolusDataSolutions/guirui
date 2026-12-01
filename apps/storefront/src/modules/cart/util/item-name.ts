import type { HttpTypes } from "@medusajs/types"

export function getCartItemName(item: HttpTypes.StoreCartLineItem) {
  const productTitle = item.product_title || item.title
  const variantTitle = item.variant?.title || item.variant_title

  return [productTitle, variantTitle].filter(Boolean).join(", ")
}
