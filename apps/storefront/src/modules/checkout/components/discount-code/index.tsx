"use client"

import { checkoutErrorMessage } from "@lib/util/stale-server-action"
import React, { useState, useTransition } from "react"
import { captureEvent } from "@lib/analytics/posthog"
import { applyPromoCode, removePromoCode } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import Trash from "@modules/common/icons/trash"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart
  /** A referral code the shopper holds that is not on the cart yet. */
  pendingReferralCode?: string | null
}

const DiscountCode: React.FC<DiscountCodeProps> = ({
  cart,
  pendingReferralCode,
}) => {
  const [code, setCode] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [status, setStatus] = useState("")
  const [note, setNote] = useState("")
  const [isPending, startTransition] = useTransition()

  const { promotions = [] } = cart

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = code.trim().toUpperCase()
    if (!trimmed || isPending) return

    setErrorMessage("")
    setStatus("")
    setNote("")

    startTransition(async () => {
      try {
        const res = await applyPromoCode(trimmed)
        if (!res.success) {
          setErrorMessage(res.error || "Invalid coupon code")
          return
        }

        setCode("")
        captureEvent("promotion_applied", { pending: Boolean(res.pending) })
        if (res.pending) {
          const message = res.message || `${trimmed} will be applied at checkout.`
          setNote(message)
          setStatus(message)
          return
        }
        if (res.message) {
          setNote(res.message)
          setStatus(`Coupon ${trimmed} applied. ${res.message}`)
          return
        }
        setStatus(`Coupon ${trimmed} applied.`)
      } catch (err) {
        setErrorMessage(
          checkoutErrorMessage(
            err,
            "Couldn’t apply the coupon code. Please try again."
          )
        )
      }
    })
  }

  const handleRemove = async (promoCode: string) => {
    setErrorMessage("")
    setStatus("")
    setNote("")
    startTransition(async () => {
      try {
        const res = await removePromoCode(promoCode)
        if (!res.success) {
          setErrorMessage(res.error || "Failed to remove coupon code")
          return
        }

        setStatus(`Coupon ${promoCode} removed.`)
      } catch (err) {
        setErrorMessage(
          checkoutErrorMessage(
            err,
            "Couldn’t remove the coupon code. Please try again."
          )
        )
      }
    })
  }

  return (
    <div className="w-full flex flex-col py-2" data-testid="discount-container">
      <div role="status" className="sr-only">{status}</div>
      {/* Input row */}
      <form onSubmit={handleApply} className="w-full">
        <label
          htmlFor="promotion-input"
          className="block mb-1.5 label-eyebrow"
        >
          Coupon or promo code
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
            className="storefront-field min-w-0 flex-1 px-3.5 text-sm"
            data-testid="discount-input"
          />
          <button
            type="submit"
            disabled={isPending || !code.trim()}
            className="btn-ink shrink-0 px-4"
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

        {note ? (
          <p
            className="text-xs text-ink-muted font-sans mt-1.5 leading-snug"
            data-testid="discount-pending-message"
          >
            {note}
          </p>
        ) : (
          pendingReferralCode && (
            <p
              className="text-xs text-ink-muted font-sans mt-1.5 leading-snug"
              data-testid="discount-pending-referral"
            >
              Your code {pendingReferralCode} will be applied at checkout.
            </p>
          )
        )}
      </form>

      {/* Applied promotions */}
      {promotions.length > 0 && (
        <div className="w-full flex flex-col gap-y-2 mt-3 pt-3 border-t border-mist">
          <span className="label-eyebrow">
            Applied promotions
          </span>
          {promotions.map((promotion) => {
            const isPercent =
              promotion.application_method?.type === "percentage"
            const val = promotion.application_method?.value
            const discountLabel =
              val !== undefined && val !== null
                ? isPercent
                  ? `${val}% off`
                  : convertToLocale({ labelCurrency: true, 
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
                className="flex items-center justify-between border-b border-mist py-1.5"
                data-testid="discount-row"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="font-semibold text-ink text-storefront-small"
                    data-testid="discount-code"
                  >
                    {promotion.code}
                  </span>
                  {discountLabel && (
                    <span className="text-matcha-dark font-medium text-storefront-small">
                      ({discountLabel})
                    </span>
                  )}
                  {promotion.is_automatic && (
                    <span className="label-eyebrow">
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
                    className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-ink-muted hover:text-ember transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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
