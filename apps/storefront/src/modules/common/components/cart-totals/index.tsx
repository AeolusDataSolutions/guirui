"use client"

import { convertToLocale } from "@lib/util/money"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    subtotal?: number | null
    tax_total?: number | null
    currency_code: string
    item_subtotal?: number | null
    shipping_subtotal?: number | null
    discount_subtotal?: number | null
  }
  /** Label for the discount row. Defaults to "Discount". */
  discountLabel?: string
  /**
   * "full" (default) renders the shipping/discount/taxes/total ledger.
   * "compact" renders only the net subtotal plus a shipping/taxes caption —
   * for cart surfaces where delivery and tax address are not known yet.
   */
  variant?: "full" | "compact"
}

const CartTotals: React.FC<CartTotalsProps> = ({
  totals,
  discountLabel = "Discount",
  variant = "full",
}) => {
  const {
    currency_code,
    total,
    tax_total,
    item_subtotal,
    shipping_subtotal,
    discount_subtotal,
  } = totals

  if (variant === "compact") {
    const netSubtotal = Math.max(
      0,
      (item_subtotal ?? 0) - (discount_subtotal ?? 0)
    )

    return (
      <div>
        <div className="flex justify-between gap-3 text-storefront-small text-ink-muted tabular-nums">
          <span>Subtotal</span>
          <span data-testid="cart-subtotal" data-value={netSubtotal}>
            {convertToLocale({ labelCurrency: true, amount: netSubtotal, currency_code })}
          </span>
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
          <span data-testid="cart-subtotal" data-value={item_subtotal || 0}>
            {convertToLocale({ labelCurrency: true, amount: item_subtotal ?? 0, currency_code })}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Shipping</span>
          <span data-testid="cart-shipping" data-value={shipping_subtotal || 0}>
            {convertToLocale({ labelCurrency: true, amount: shipping_subtotal ?? 0, currency_code })}
          </span>
        </div>
        {!!discount_subtotal && (
          <div className="flex justify-between gap-3">
            <span>{discountLabel}</span>
            <span
              className="text-ink"
              data-testid="cart-discount"
              data-value={discount_subtotal || 0}
            >
              -{" "}
              {convertToLocale({ labelCurrency: true, 
                amount: discount_subtotal ?? 0,
                currency_code,
              })}
            </span>
          </div>
        )}
        {!!tax_total && (
          <div className="flex justify-between gap-3">
            <span>Taxes</span>
            <span data-testid="cart-taxes" data-value={tax_total || 0}>
              {convertToLocale({ labelCurrency: true, amount: tax_total ?? 0, currency_code })}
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
          {convertToLocale({ labelCurrency: true, amount: total ?? 0, currency_code })}
        </span>
      </div>
      <div className="mt-4 h-px bg-mist" />
    </div>
  )
}

export default CartTotals
