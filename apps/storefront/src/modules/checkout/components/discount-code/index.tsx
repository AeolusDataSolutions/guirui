"use client"

import React, { useState, useTransition } from "react"
import { applyPromoCode, removePromoCode } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import Trash from "@modules/common/icons/trash"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart
}

const DiscountCode: React.FC<DiscountCodeProps> = ({ cart }) => {
  const [code, setCode] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [isPending, startTransition] = useTransition()

  const { promotions = [] } = cart

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage("")

    const trimmed = code.trim().toUpperCase()
    if (!trimmed) {
      return
    }

    startTransition(async () => {
      const res = await applyPromoCode(trimmed)
      if (!res.success) {
        setErrorMessage(res.error || "Invalid coupon code")
      } else {
        setCode("")
        setErrorMessage("")
      }
    })
  }

  const handleRemove = async (promoCode: string) => {
    setErrorMessage("")
    startTransition(async () => {
      const res = await removePromoCode(promoCode)
      if (!res.success) {
        setErrorMessage(res.error || "Failed to remove coupon code")
      }
    })
  }

  return (
    <div className="w-full flex flex-col py-2" data-testid="discount-container">
      {/* Input row */}
      <form onSubmit={handleApply} className="w-full">
        <label
          htmlFor="promotion-input"
          className="block font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted mb-1.5"
        >
          Coupon / Promo Code
        </label>
        <div className="flex w-full gap-2">
          <input
            id="promotion-input"
            name="code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. WELCOME10"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="flex-1 min-w-0 min-h-[44px] px-3.5 text-sm font-mono tracking-wider uppercase bg-paper-light border border-mist-strong text-ink rounded-none placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-ink-muted/75 hover:border-ink/60 focus:outline-none focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha transition-colors"
            data-testid="discount-input"
          />
          <button
            type="submit"
            disabled={isPending || !code.trim()}
            className="min-h-[44px] px-4 bg-matcha text-paper-light border border-matcha text-xs font-mono uppercase tracking-label hover:bg-matcha-dark hover:border-matcha-dark transition-colors disabled:opacity-45 disabled:pointer-events-none flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"
            data-testid="discount-apply-button"
          >
            {isPending ? "Applying..." : "Apply"}
          </button>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="text-xs text-ember font-sans mt-1.5 leading-snug"
            data-testid="discount-error-message"
          >
            {errorMessage}
          </p>
        )}
      </form>

      {/* Applied promotions */}
      {promotions.length > 0 && (
        <div className="w-full flex flex-col gap-y-2 mt-3 pt-3 border-t border-mist">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            Applied Promotions
          </span>
          {promotions.map((promotion) => {
            const isPercent =
              promotion.application_method?.type === "percentage"
            const val = promotion.application_method?.value
            const discountLabel =
              val !== undefined && val !== null
                ? isPercent
                  ? `${val}% off`
                  : convertToLocale({
                      amount: +val,
                      currency_code:
                        promotion.application_method?.currency_code ||
                        cart.currency_code ||
                        "USD",
                    })
                : null

            return (
              <div
                key={promotion.id}
                className="flex items-center justify-between py-1.5 px-3 bg-paper-deep/50 border border-mist"
                data-testid="discount-row"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="font-mono text-xs font-semibold text-ink uppercase tracking-wider"
                    data-testid="discount-code"
                  >
                    {promotion.code}
                  </span>
                  {discountLabel && (
                    <span className="text-xs font-mono text-matcha-dark font-medium">
                      ({discountLabel})
                    </span>
                  )}
                  {promotion.is_automatic && (
                    <span className="text-[10px] font-mono text-ink-muted uppercase tracking-widest bg-paper-deep px-1.5 py-0.5 border border-mist">
                      Auto
                    </span>
                  )}
                </div>

                {!promotion.is_automatic && promotion.code && (
                  <button
                    type="button"
                    onClick={() => handleRemove(promotion.code!)}
                    disabled={isPending}
                    aria-label={`Remove coupon ${promotion.code}`}
                    className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-ink-muted hover:text-ember transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha"
                    data-testid="remove-discount-button"
                  >
                    <Trash size={14} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default DiscountCode
