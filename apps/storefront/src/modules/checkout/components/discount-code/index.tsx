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
          className="block text-[11px] uppercase tracking-wider font-mono text-ink/70 mb-1.5"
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
            className="flex-1 min-w-0 h-10 px-3 text-[13px] font-mono tracking-wider uppercase bg-paper-light border border-ink/20 text-ink placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-ink/40 focus:outline-none focus:border-ink transition-colors"
            data-testid="discount-input"
          />
          <button
            type="submit"
            disabled={isPending || !code.trim()}
            className="h-10 px-4 bg-ink text-paper text-[11px] font-mono uppercase tracking-wider font-semibold hover:bg-matcha-dark transition-colors disabled:opacity-40 disabled:hover:bg-ink flex items-center justify-center shrink-0"
            data-testid="discount-apply-button"
          >
            {isPending ? "Applying..." : "Apply"}
          </button>
        </div>

        {errorMessage && (
          <p
            className="text-[12px] text-red-600 font-sans mt-1.5 leading-snug"
            data-testid="discount-error-message"
          >
            {errorMessage}
          </p>
        )}
      </form>

      {/* Applied promotions */}
      {promotions.length > 0 && (
        <div className="w-full flex flex-col gap-y-1.5 mt-3 pt-3 border-t border-ink/10">
          <span className="text-[11px] uppercase tracking-wider font-mono text-ink/60">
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
                className="flex items-center justify-between py-1.5 px-2 bg-paper-deep/50 border border-ink/10"
                data-testid="discount-row"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="font-mono text-[12px] font-bold text-ink uppercase tracking-wider"
                    data-testid="discount-code"
                  >
                    {promotion.code}
                  </span>
                  {discountLabel && (
                    <span className="text-[11px] font-mono text-matcha-dark font-medium">
                      ({discountLabel})
                    </span>
                  )}
                  {promotion.is_automatic && (
                    <span className="text-[10px] font-sans text-ink/50 uppercase tracking-widest bg-ink/5 px-1 py-0.5">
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
                    className="p-1 text-ink/50 hover:text-red-600 transition-colors"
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
