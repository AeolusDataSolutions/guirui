"use client"

import { identify, track } from "@lib/klaviyo"
import { HttpTypes } from "@medusajs/types"
import { useEffect } from "react"

/** Klaviyo "Started Checkout", which powers abandoned-checkout flows. */
export default function TrackStartedCheckout({
  cart,
  checkoutUrl,
}: {
  cart: HttpTypes.StoreCart
  checkoutUrl: string
}) {
  useEffect(() => {
    if (cart.email) {
      identify({ email: cart.email })
    }
    track("Started Checkout", {
      $event_id: `${cart.id}_${Math.floor(Date.now() / 1000 / 3600)}`,
      $value: cart.total,
      Currency: cart.currency_code,
      CheckoutURL: checkoutUrl,
      ItemNames: cart.items?.map((i) => i.product_title ?? i.title),
      Items: cart.items?.map((i) => ({
        ProductID: i.product_id,
        SKU: i.variant_sku,
        ProductName: i.product_title ?? i.title,
        Quantity: i.quantity,
        ItemPrice: i.unit_price,
        ImageURL: i.thumbnail,
      })),
    })
  }, [cart.id, cart.email, cart.total, cart.currency_code, cart.items, checkoutUrl])

  return null
}
