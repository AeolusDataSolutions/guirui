"use client"

import { track } from "@lib/klaviyo"
import { HttpTypes } from "@medusajs/types"
import { useEffect } from "react"

/** Sends Klaviyo's "Viewed Product" event, used by browse-abandonment flows. */
export default function TrackViewedProduct({
  product,
  url,
}: {
  product: HttpTypes.StoreProduct
  url: string
}) {
  useEffect(() => {
    const variant = product.variants?.[0]
    track("Viewed Product", {
      ProductName: product.title,
      ProductID: product.id,
      SKU: variant?.sku,
      Categories: product.categories?.map((c) => c.name),
      ImageURL: product.thumbnail,
      URL: url,
      Price: variant?.calculated_price?.calculated_amount,
      Currency: variant?.calculated_price?.currency_code,
    })
  }, [product, url])

  return null
}
