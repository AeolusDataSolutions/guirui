"use client"

import { checkoutErrorMessage } from "@/lib/util/stale-server-action"
import { applyPromotionCodesSafe } from "@/lib/data/cart"
import { getCartApprovalStatus } from "@/lib/util/get-cart-approval-status"
import { convertToLocale } from "@/lib/util/money"
import Trash from "@/modules/common/icons/trash"
import { B2BCart } from "@/types"
import { ChevronDownMini, ChevronUpMini } from "@medusajs/icons"
import Tag from "@/modules/common/components/tag"
import Button from "@/modules/common/components/button"
import { Text } from "@medusajs/ui"
import { usePathname } from "next/navigation"
import React, { useState, useTransition } from "react"
import ErrorMessage from "../error-message"

type PromotionCodeProps = {
  cart: B2BCart
}

const PromotionCode: React.FC<PromotionCodeProps> = ({ cart }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [codeInput, setCodeInput] = useState("")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const pathname = usePathname()

  const isCheckout = pathname.includes("/checkout")

  const { promotions = [] } = cart

  const { isPendingAdminApproval, isPendingSalesManagerApproval } =
    getCartApprovalStatus(cart)

  const isPendingApproval =
    isPendingAdminApproval || isPendingSalesManagerApproval

  const removePromotionCode = (code: string) => {
    setErrorMessage(null)
    const remaining = promotions
      .map((p) => p.code)
      .filter((c): c is string => Boolean(c) && c !== code)

    startTransition(async () => {
      try {
        const res = await applyPromotionCodesSafe(remaining)
        if (!res.success) {
          setErrorMessage(res.error)
        }
      } catch (err) {
        setErrorMessage(
          checkoutErrorMessage(err, "Could not update the promotion code.")
        )
      }
    })
  }

  const handleApply = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = codeInput.trim()
    if (!trimmed || isPending) {
      return
    }

    setErrorMessage(null)
    const existing = promotions
      .map((p) => p.code)
      .filter((c): c is string => Boolean(c))
    const nextCodes = Array.from(new Set([...existing, trimmed]))

    startTransition(async () => {
      try {
        const res = await applyPromotionCodesSafe(nextCodes)
        if (!res.success) {
          setErrorMessage(res.error)
          return
        }
        setCodeInput("")
      } catch (err) {
        setErrorMessage(
          checkoutErrorMessage(err, "Could not apply the promotion code.")
        )
      }
    })
  }

  return (
    <div className="w-full flex flex-col">
      <div className="txt-medium">
        {!isCheckout && !isPendingApproval && (
          <form onSubmit={handleApply} className="w-full mb-5">
            <button
              onClick={() => {
                setIsOpen(!isOpen)
                setErrorMessage(null)
              }}
              type="button"
              className="my-2 flex min-h-11 items-center gap-x-1 text-sm text-ink underline-offset-4 hover:underline"
              data-testid="add-discount-button"
            >
              Enter promotion code{" "}
              {isOpen ? <ChevronUpMini /> : <ChevronDownMini />}
            </button>

            {isOpen && (
              <>
                <div className="grid grid-cols-[1fr_auto] w-full gap-x-2">
                  <input
                    className="storefront-field w-full px-3"
                    id="promotion-input"
                    name="code"
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value)
                      if (errorMessage) setErrorMessage(null)
                    }}
                    disabled={isPending}
                    autoFocus={false}
                    data-testid="discount-input"
                  />
                  <Button
                    type="submit"
                    className="w-fit"
                    variant="secondary"
                    isLoading={isPending}
                    disabled={isPending || !codeInput.trim()}
                    data-testid="discount-apply-button"
                  >
                    Apply
                  </Button>
                </div>

                <ErrorMessage
                  error={errorMessage}
                  data-testid="discount-error-message"
                />
              </>
            )}
          </form>
        )}

        {promotions.length > 0 && (
          <div className="w-full flex items-center">
            <div className="flex flex-col w-full">
              <p className="mb-2 text-sm text-ink">
                Promotion{promotions.length > 1 ? "s" : ""} applied:
              </p>

              {promotions.map((promotion) => {
                return (
                  <div
                    key={promotion.id}
                    className="flex items-center justify-between w-full max-w-full mb-2"
                    data-testid="discount-row"
                  >
                    <Text className="flex gap-x-1 items-baseline txt-small-plus w-4/5 pr-1">
                      <span className="truncate" data-testid="discount-code">
                        <Tag>
                          {promotion.code}
                        </Tag>{" "}
                        (
                        {promotion.application_method?.value !== undefined &&
                          promotion.application_method.currency_code !==
                            undefined && (
                            <>
                              {promotion.application_method.type ===
                              "percentage"
                                ? `${promotion.application_method.value}%`
                                : convertToLocale({
                                    amount: promotion.application_method.value,
                                    currency_code:
                                      promotion.application_method
                                        .currency_code,
                                  })}
                            </>
                          )}
                        )
                      </span>
                    </Text>
                    {!promotion.is_automatic && !isCheckout && (
                      <button
                        className="flex items-center"
                        onClick={() => {
                          if (!promotion.code) {
                            return
                          }

                          removePromotionCode(promotion.code)
                        }}
                        data-testid="remove-discount-button"
                      >
                        <Trash size={14} />
                        <span className="sr-only">
                          Remove discount code from order
                        </span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PromotionCode
