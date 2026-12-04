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
  price: HttpTypes.StorePrice
) => {
  const priceRule = (price.price_rules || []).find(
    (pr) => pr.attribute === "item_total"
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

interface ShippingPriceNudgeProps {
  variant?: "popup" | "inline"
  cart: StoreCart
  shippingOptions: StoreCartShippingOption[]
  /** Only applied to the inline variant. */
  className?: string
}

export default function ShippingPriceNudge({
  variant = "inline",
  cart,
  shippingOptions,
  className,
}: ShippingPriceNudgeProps) {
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
            (priceRule) => priceRule.attribute === "item_total"
          )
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
    return (
      <FreeShippingInline
        cart={cart}
        price={freeShippingPrice}
        className={className}
      />
    )
  }
}

interface FreeShippingInlineProps {
  cart: StoreCart
  price: StorePrice & {
    target_reached: boolean
    target_remaining: number
    remaining_percentage: number
  }
  className?: string
}

function FreeShippingInline({
  cart,
  price,
  className,
}: FreeShippingInlineProps) {
  const progress = price.target_reached
    ? 100
    : Math.min(100, Math.max(0, price.remaining_percentage))
  const amount = convertToLocale({
    amount: price.target_remaining,
    currency_code: cart.currency_code,
  })

  return (
    <div
      className={clx("flex flex-col gap-2", className)}
      data-testid="free-shipping-inline"
    >
      <p className="text-[13px] leading-snug text-ink" aria-live="polite">
        {price.target_reached ? (
          <span className="flex items-center gap-1.5">
            <CheckCircleSolid
              className="shrink-0 text-ink"
              aria-hidden="true"
            />
            Your order qualifies for free standard shipping
          </span>
        ) : (
          <>
            <span className="font-medium tabular-nums">{amount}</span> away from
            free standard shipping
          </>
        )}
      </p>
      <div
        role="progressbar"
        aria-label="Progress toward free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="h-[2px] w-full bg-mist"
      >
        <div
          className="h-full bg-ink motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: `${progress}%` }}
        />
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
  const isOpen = !isCartPage && !price.target_reached && !isClosed

  useEffect(() => {
    setShippingNudgeVisible(isOpen)
    return () => setShippingNudgeVisible(false)
  }, [isOpen])

  // Pad the page while the strip is open so it never covers the page's end.
  useEffect(() => {
    document.body.classList.toggle("has-shipping-strip", isOpen)
    return () => document.body.classList.remove("has-shipping-strip")
  }, [isOpen])

  // The cart page shows its own totals; a strip there only covers
  // the line items.
  if (isCartPage) {
    return null
  }

  const onProductPage = pathname?.includes("/products/")

  const progress = Math.min(100, Math.max(0, price.remaining_percentage))
  const reached = price.target_reached
  const amount = convertToLocale({
    amount: price.target_remaining,
    currency_code: cart.currency_code,
  })

  return (
    <div
      className={clx(
        "fixed inset-x-0 bottom-0 z-40 bg-paper/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(52,53,42,0.3)] backdrop-blur-md motion-safe:transition-[opacity,transform] motion-safe:duration-300",
        {
          // Product pages own the bottom edge on phones with their sticky add-to-cart bar.
          "hidden small:block": onProductPage,
          "opacity-0 invisible translate-y-full": !isOpen,
          "delay-1000": price.target_reached,
          "opacity-100 visible translate-y-0": isOpen,
        }
      )}
    >
      {/* the progress bar IS the strip's top edge */}
      <div
        role="progressbar"
        aria-label="Progress toward free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="h-[2px] w-full bg-mist"
      >
        <div
          className="h-full bg-ink motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="content-container flex min-h-12 items-center gap-3 small:gap-6">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink">
          {reached ? (
            <span className="flex items-center gap-1.5">
              <CheckCircleSolid className="inline-block text-ink" />
              Free shipping unlocked
            </span>
          ) : (
            <>
              <span className="font-medium tabular-nums">{amount}</span>{" "}
              {/* Shorter on phones so the line never wraps. */}
              <span className="xsmall:hidden">to</span>
              <span className="hidden xsmall:inline">away from</span> free
              shipping
            </>
          )}
        </p>
        <LocalizedClientLink
          href="/cart"
          className="inline-flex min-h-10 shrink-0 items-center text-xs font-medium uppercase tracking-label text-ink underline decoration-mist underline-offset-4 hover:decoration-ink"
        >
          View cart
        </LocalizedClientLink>
        <button
          type="button"
          aria-label="Close free shipping notice"
          onClick={close}
          className="-mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center text-ink-muted hover:text-ink motion-safe:transition-colors"
        >
          <XMark />
        </button>
      </div>
    </div>
  )
}
