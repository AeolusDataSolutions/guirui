"use client"

import { setShippingNudgeVisible } from "@lib/util/shipping-nudge"
import { convertToLocale } from "@lib/util/money"
import { CheckCircleSolid, XMark } from "@medusajs/icons"
import {
  HttpTypes,
  StoreCart,
  StoreCartShippingOption,
  StorePrice,
} from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { StoreFreeShippingPrice } from "types/global"

const computeTarget = (
  cart: HttpTypes.StoreCart,
  price: HttpTypes.StorePrice,
) => {
  const priceRule = (price.price_rules || []).find(
    (pr) => pr.attribute === "item_total",
  )!

  const currentAmount = cart.item_total
  const targetAmount = parseFloat(priceRule.value)

  if (priceRule.operator === "gt") {
    return {
      current_amount: currentAmount,
      target_amount: targetAmount,
      target_reached: currentAmount > targetAmount,
      target_remaining:
        currentAmount > targetAmount ? 0 : targetAmount + 1 - currentAmount,
      remaining_percentage: (currentAmount / targetAmount) * 100,
    }
  } else if (priceRule.operator === "gte") {
    return {
      current_amount: currentAmount,
      target_amount: targetAmount,
      target_reached: currentAmount > targetAmount,
      target_remaining:
        currentAmount > targetAmount ? 0 : targetAmount - currentAmount,
      remaining_percentage: (currentAmount / targetAmount) * 100,
    }
  } else if (priceRule.operator === "lt") {
    return {
      current_amount: currentAmount,
      target_amount: targetAmount,
      target_reached: targetAmount > currentAmount,
      target_remaining:
        targetAmount > currentAmount ? 0 : currentAmount + 1 - targetAmount,
      remaining_percentage: (currentAmount / targetAmount) * 100,
    }
  } else if (priceRule.operator === "lte") {
    return {
      current_amount: currentAmount,
      target_amount: targetAmount,
      target_reached: targetAmount > currentAmount,
      target_remaining:
        targetAmount > currentAmount ? 0 : currentAmount - targetAmount,
      remaining_percentage: (currentAmount / targetAmount) * 100,
    }
  } else {
    return {
      current_amount: currentAmount,
      target_amount: targetAmount,
      target_reached: currentAmount === targetAmount,
      target_remaining:
        targetAmount > currentAmount ? 0 : targetAmount - currentAmount,
      remaining_percentage: (currentAmount / targetAmount) * 100,
    }
  }
}

export default function ShippingPriceNudge({
  variant = "inline",
  cart,
  shippingOptions,
}: {
  variant?: "popup" | "inline"
  cart: StoreCart
  shippingOptions: StoreCartShippingOption[]
}) {
  if (!cart || !shippingOptions?.length) {
    return
  }

  // Check if any shipping options have a conditional price based on item_total
  const freeShippingPrice = shippingOptions
    .map((shippingOption) => {
      const calculatedPrice = shippingOption.calculated_price

      if (!calculatedPrice) {
        return
      }

      // Get all prices that are:
      // 1. Currency code is same as the cart's
      // 2. Have a rule that is set on item_total
      const validCurrencyPrices = shippingOption.prices.filter(
        (price) =>
          price.currency_code === cart.currency_code &&
          (price.price_rules || []).some(
            (priceRule) => priceRule.attribute === "item_total",
          ),
      )

      return validCurrencyPrices.map((price) => {
        return {
          ...price,
          shipping_option_id: shippingOption.id,
          ...computeTarget(cart, price),
        }
      })
    })
    .flat(1)
    .filter(Boolean)
    // We focus here entirely on free shipping, but this can be edited to handle multiple layers
    // of reduced shipping prices.
    .find((price) => price?.amount === 0)

  if (!freeShippingPrice) {
    return
  }

  if (variant === "popup") {
    return <FreeShippingPopup cart={cart} price={freeShippingPrice} />
  } else {
    return <FreeShippingInline cart={cart} price={freeShippingPrice} />
  }
}

function FreeShippingInline({
  cart,
  price,
}: {
  cart: StoreCart
  price: StorePrice & {
    target_reached: boolean
    target_remaining: number
    remaining_percentage: number
  }
}) {
  return (
    <div className="bg-paper-deep p-4">
      <div className="space-y-2">
        <div className="label-eyebrow flex justify-between gap-3">
          <div>
            {price.target_reached ? (
              <div className="flex items-center gap-1.5">
                {" "}
                <CheckCircleSolid className="inline-block text-ink" />{" "}
                Free shipping unlocked
              </div>
            ) : (
              "Free standard shipping"
            )}
          </div>

          <div
            className={clx("visible", {
              "opacity-0 invisible": price.target_reached,
            })}
          >
            Only{" "}
            <span className="tabular-nums text-ink">
              {convertToLocale({
                amount: price.target_remaining,
                currency_code: cart.currency_code,
              })}
            </span>{" "}
            away
          </div>
        </div>
        <div className="flex h-1.5 bg-mist">
          <div
            className="h-full max-w-full bg-ink motion-safe:transition-[width] motion-safe:duration-300"
            style={{ width: `${price.remaining_percentage}%` }}
          ></div>
        </div>
      </div>
    </div>
  )
}

/** Remembers a closed card for the rest of the browser session. */
const DISMISSED_KEY = "guirui:free-shipping-popup-dismissed"

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) === "1"
  } catch {
    // Storage can be unavailable (privacy modes); fall back to showing it.
    return false
  }
}

function writeDismissed(): void {
  try {
    window.sessionStorage.setItem(DISMISSED_KEY, "1")
  } catch {
    // Storage can be unavailable; the card still closes for this page view.
  }
}

function FreeShippingPopup({
  cart,
  price,
}: {
  cart: StoreCart
  price: StoreFreeShippingPrice
}) {
  // Start hidden so a dismissed card never flashes in before the session check.
  const [isClosed, setIsClosed] = useState(true)
  const pathname = usePathname()

  useEffect(() => {
    setIsClosed(readDismissed())
  }, [])

  const close = () => {
    setIsClosed(true)
    writeDismissed()
  }

  const isCartPage = Boolean(pathname?.includes("/cart"))
  const isPopupVisible = !isCartPage && !price.target_reached && !isClosed

  useEffect(() => {
    setShippingNudgeVisible(isPopupVisible)
    return () => setShippingNudgeVisible(false)
  }, [isPopupVisible])

  // The cart page shows its own totals; a floating card there only covers
  // the line items.
  if (isCartPage) {
    return null
  }

  const onProductPage = pathname?.includes("/products/")

  return (
    <div
      className={clx(
        "fixed inset-x-4 small:inset-x-auto small:right-5 small:bottom-5 flex flex-col items-end gap-2 motion-safe:transition-opacity motion-safe:duration-300 z-40",
        {
          // Product pages have a sticky add-to-cart bar on mobile: sit above it.
          "bottom-32": onProductPage,
          "bottom-4": !onProductPage,
          "opacity-0 invisible delay-1000": price.target_reached,
          "opacity-0 invisible": isClosed,
          "opacity-100 visible": !price.target_reached && !isClosed,
        },
      )}
    >
      <button
        type="button"
        aria-label="Close free shipping notice"
        className="nav-icon bg-paper-deep hover:bg-mist"
        onClick={close}
      >
        <XMark />
      </button>

      <div className="w-full border border-mist bg-paper-deep p-4 small:w-[400px] small:p-5">
        <div className="pb-4 space-y-3">
          <div className="label-eyebrow flex justify-between gap-4">
            <div>
              {price.target_reached ? (
                <div className="flex items-center gap-1.5">
                  <CheckCircleSolid className="inline-block text-ink" />{" "}
                  Free shipping unlocked
                </div>
              ) : (
                "Free standard shipping"
              )}
            </div>

            <div
              className={clx("visible text-right", {
                "opacity-0 invisible": price.target_reached,
              })}
            >
              <span className="tabular-nums text-ink">
                {convertToLocale({
                  amount: price.target_remaining,
                  currency_code: cart.currency_code,
                })}
              </span>{" "}
              away
            </div>
          </div>
          <div className="flex h-1.5 bg-mist">
            <div
              className="h-full max-w-full bg-ink motion-safe:transition-[width] motion-safe:duration-300"
              style={{ width: `${price.remaining_percentage}%` }}
            ></div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <LocalizedClientLink
            className="btn-ink flex-1 whitespace-nowrap px-3"
            href="/cart"
          >
            View cart
          </LocalizedClientLink>

          <LocalizedClientLink
            className="btn-secondary flex-1 whitespace-nowrap bg-paper px-3"
            href="/#lineup"
          >
            Keep shopping
          </LocalizedClientLink>
        </div>
      </div>
    </div>
  )
}
