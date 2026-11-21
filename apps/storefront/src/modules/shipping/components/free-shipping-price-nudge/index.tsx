"use client"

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
import { useState } from "react"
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
    <div className="bg-neutral-100 p-2 rounded-lg border">
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-neutral-600">
          <div>
            {price.target_reached ? (
              <div className="flex items-center gap-1.5">
                {" "}
                <CheckCircleSolid className="text-green-500 inline-block" />{" "}
                Free Shipping unlocked!
              </div>
            ) : (
              `Unlock Free Shipping`
            )}
          </div>

          <div
            className={clx("visible", {
              "opacity-0 invisible": price.target_reached,
            })}
          >
            Only{" "}
            <span className="text-neutral-950">
              {convertToLocale({
                amount: price.target_remaining,
                currency_code: cart.currency_code,
              })}
            </span>{" "}
            away
          </div>
        </div>
        <div className="flex justify-between gap-1">
          <div
            className={clx(
              "bg-gradient-to-r from-zinc-400 to-zinc-500 h-1 rounded-full max-w-full duration-500 ease-in-out",
              {
                "from-green-400 to-green-500": price.target_reached,
              },
            )}
            style={{ width: `${price.remaining_percentage}%` }}
          ></div>
          <div className="bg-neutral-300 h-1 rounded-full w-fit flex-grow"></div>
        </div>
      </div>
    </div>
  )
}

function FreeShippingPopup({
  cart,
  price,
}: {
  cart: StoreCart
  price: StoreFreeShippingPrice
}) {
  const [isClosed, setIsClosed] = useState(false)
  const pathname = usePathname()

  // The cart page shows its own totals; a floating card there only covers
  // the line items.
  if (pathname?.includes("/cart")) {
    return null
  }

  const onProductPage = pathname?.includes("/products/")

  return (
    <div
      className={clx(
        "fixed inset-x-4 small:inset-x-auto small:right-5 small:bottom-5 flex flex-col items-end gap-2 transition-all duration-500 ease-in-out z-40",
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
        className="bg-ink text-paper p-2 border-rule border-paper/30 hover:bg-matcha-dark"
        onClick={() => setIsClosed(true)}
      >
        <XMark />
      </button>

      <div className="w-full small:w-[400px] bg-ink text-paper p-5 border-rule border-paper/30 shadow-[0_18px_40px_-12px_rgba(17,17,17,0.45)]">
        <div className="pb-4 space-y-3">
          <div className="flex justify-between gap-4 font-mono text-[11px] uppercase tracking-label text-paper/70">
            <div>
              {price.target_reached ? (
                <div className="flex items-center gap-1.5">
                  <CheckCircleSolid className="text-matcha-pale inline-block" />{" "}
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
              <span className="text-paper">
                {convertToLocale({
                  amount: price.target_remaining,
                  currency_code: cart.currency_code,
                })}
              </span>{" "}
              away
            </div>
          </div>
          <div className="flex h-1.5 bg-paper/20">
            <div
              className={clx(
                "h-full max-w-full bg-matcha-light duration-500 ease-in-out",
                { "bg-matcha-pale": price.target_reached },
              )}
              style={{ width: `${price.remaining_percentage}%` }}
            ></div>
          </div>
        </div>

        <div className="flex gap-3 font-mono text-xs uppercase tracking-label">
          <LocalizedClientLink
            className="border-rule border-paper px-4 py-3 hover:bg-paper hover:text-ink transition-colors"
            href="/cart"
          >
            View cart
          </LocalizedClientLink>

          <LocalizedClientLink
            className="flex-grow bg-paper text-ink border-rule border-paper px-4 py-3 text-center hover:bg-matcha-pale transition-colors"
            href="/store"
          >
            Keep shopping
          </LocalizedClientLink>
        </div>
      </div>
    </div>
  )
}
