"use client"

import { useCart } from "@/lib/context/cart-context"
import { convertToLocale } from "@/lib/util/money"
import React from "react"

type CartTotalsProps = {
  /**
   * "compact" renders only the net subtotal plus a shipping/taxes caption —
   * for cart surfaces where delivery and tax address are not known yet.
   * "full" renders the shipping/discount/taxes/total ledger.
   */
  variant?: "full" | "compact"
}

const CartTotals: React.FC<CartTotalsProps> = ({ variant = "full" }) => {
  const { isUpdatingCart, cart } = useCart()

  if (!cart) return null

  const {
    currency_code,
    total,
    item_subtotal,
    tax_total,
    shipping_total,
    discount_total,
    gift_card_total,
  } = cart

  if (variant === "compact") {
    const discount = discount_total ?? 0
    const netSubtotal = Math.max(0, (item_subtotal ?? 0) - discount)

    return (
      <div>
        <div className="flex flex-col gap-3 tabular-nums">
          <div className="flex items-baseline justify-between gap-3 text-storefront-body font-medium text-ink">
            <span>Subtotal</span>
            {isUpdatingCart ? (
              <div className="h-6 w-24 animate-pulse bg-paper" />
            ) : (
              <span
                data-testid="cart-item-subtotal"
                data-value={item_subtotal ?? 0}
              >
                {convertToLocale({ amount: item_subtotal ?? 0, currency_code })}
              </span>
            )}
          </div>
          {!isUpdatingCart && discount > 0 && (
            <>
              <div className="flex justify-between gap-3 text-storefront-small text-ink-muted">
                <span>Discount</span>
                <span
                  className="text-ink"
                  data-testid="cart-discount"
                  data-value={discount}
                >
                  - {convertToLocale({ amount: discount, currency_code })}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 text-storefront-body font-medium text-ink">
                <span>Estimated total</span>
                <span
                  data-testid="cart-estimated-total"
                  data-value={netSubtotal}
                >
                  {convertToLocale({ amount: netSubtotal, currency_code })}
                </span>
              </div>
            </>
          )}
        </div>
        <p className="mt-1 text-storefront-small text-ink-muted">
          Shipping &amp; taxes calculated at checkout
        </p>
      </div>
    )
  }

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
      <div className="flex items-baseline justify-between gap-3 text-storefront-body font-medium text-ink tabular-nums">
        <span>Total</span>
        {isUpdatingCart ? (
          <div className="h-6 w-28 animate-pulse bg-paper" />
        ) : (
          <span data-testid="cart-total" data-value={total || 0}>
            {convertToLocale({ amount: total ?? 0, currency_code })}
          </span>
        )}
      </div>
    </div>
  )
}

export default CartTotals
