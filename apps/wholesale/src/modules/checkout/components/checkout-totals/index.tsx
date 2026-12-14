"use client"

import { convertToLocale } from "@/lib/util/money"
import { B2BCart, B2BOrder } from "@/types"
import React from "react"

const CheckoutTotals: React.FC<{
  cartOrOrder: B2BCart | B2BOrder
}> = ({ cartOrOrder }) => {
  if (!cartOrOrder) return null

  const {
    currency_code,
    total,
    item_subtotal,
    tax_total,
    shipping_total,
    discount_total,
    gift_card_total,
  } = cartOrOrder

  return (
    <div>
      <div className="flex flex-col gap-3 text-storefront-small text-ink-muted tabular-nums">
        <div className="flex justify-between gap-3">
          <span>Subtotal (excl. shipping and taxes)</span>
          <span
            data-testid="cart-item-subtotal"
            data-value={item_subtotal || 0}
          >
            {convertToLocale({ amount: item_subtotal ?? 0, currency_code })}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Shipping</span>
          <span data-testid="cart-shipping" data-value={shipping_total || 0}>
            {convertToLocale({ amount: shipping_total ?? 0, currency_code })}
          </span>
        </div>
        {!!discount_total && (
          <div className="flex justify-between gap-3">
            <span>Discount</span>
            <span
              className="text-ink"
              data-testid="cart-discount"
              data-value={discount_total || 0}
            >
              -{" "}
              {convertToLocale({ amount: discount_total ?? 0, currency_code })}
            </span>
          </div>
        )}
        {!!tax_total && (
          <div className="flex justify-between gap-3">
            <span>Taxes</span>
            <span data-testid="cart-taxes" data-value={tax_total || 0}>
              {convertToLocale({ amount: tax_total ?? 0, currency_code })}
            </span>
          </div>
        )}
        {!!gift_card_total && (
          <div className="flex justify-between gap-3">
            <span>Gift card</span>
            <span
              className="text-ink"
              data-testid="cart-gift-card-amount"
              data-value={gift_card_total || 0}
            >
              -{" "}
              {convertToLocale({ amount: gift_card_total ?? 0, currency_code })}
            </span>
          </div>
        )}
      </div>
      <div className="my-4 h-px bg-mist" />
      <div className="flex items-baseline justify-between gap-3 text-base font-medium text-ink tabular-nums">
        <span>Total</span>
        <span
          className="text-lg font-medium text-ink"
          data-testid="cart-total"
          data-value={total || 0}
        >
          {convertToLocale({ amount: total ?? 0, currency_code })}
        </span>
      </div>
    </div>
  )
}

export default CheckoutTotals
