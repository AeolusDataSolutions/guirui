"use client"

import { Transition } from "@headlessui/react"
import { useLatestCart } from "@lib/cart-store"
import { convertToLocale } from "@lib/util/money"
import { ShoppingBag } from "@medusajs/icons"
import CartStatus from "@modules/cart/components/cart-status"
import SubscriptionLineLabel from "@modules/cart/components/subscription-line-label"
import { getCartItemName } from "@modules/cart/util/item-name"
import { HttpTypes } from "@medusajs/types"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"
import Thumbnail from "@modules/products/components/thumbnail"
import { SHOW_HEADER_EVENT } from "@modules/layout/components/auto-hide-header"
import { usePathname } from "next/navigation"
import { Fragment, useEffect, useRef, useState } from "react"

export function CartLink({ count }: { count: number }) {
  return (
    <LocalizedClientLink
      className="nav-icon gap-1 px-1"
      href="/cart"
      data-testid="nav-cart-link"
    >
      <ShoppingBag className="h-5 w-5" aria-hidden="true" />
      <span className="sr-only">Cart, </span>
      <span className="text-xs tabular-nums">{count}</span>
      <span className="sr-only"> {count === 1 ? "item" : "items"}</span>
    </LocalizedClientLink>
  )
}

interface CartDropdownProps {
  cart?: HttpTypes.StoreCart | null
  shippingOptions?: HttpTypes.StoreCartShippingOption[]
}

function CartDropdown({ cart, shippingOptions = [] }: CartDropdownProps) {
  return (
    <CartStatus>
      <CartDropdownContent cart={cart} shippingOptions={shippingOptions} />
    </CartStatus>
  )
}

const CartDropdownContent = ({
  cart: serverCart,
  shippingOptions = [],
}: CartDropdownProps) => {
  const cartState = useLatestCart(serverCart)
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const totalItems =
    cartState?.items?.reduce((acc, item) => {
      return acc + item.quantity
    }, 0) || 0

  const subtotal = cartState?.item_subtotal ?? 0
  const itemRef = useRef(totalItems)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()

  const cancelTimer = () => window.clearTimeout(timer.current)
  const close = () => setCartDropdownOpen(false)

  useEffect(() => {
    const changed = itemRef.current !== totalItems
    itemRef.current = totalItems
    if (pathname.endsWith("/cart")) {
      close()
    } else if (changed) {
      window.dispatchEvent(new Event(SHOW_HEADER_EVENT))
      setCartDropdownOpen(true)
      timer.current = window.setTimeout(close, 5000)
      return cancelTimer
    }
  }, [totalItems, pathname])

  useEffect(() => {
    if (!cartDropdownOpen) return

    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return

      if (dropdownRef.current?.contains(document.activeElement)) {
        dropdownRef.current.querySelector("a")?.focus()
      }
      close()
    }

    window.addEventListener("keydown", dismiss)
    return () => window.removeEventListener("keydown", dismiss)
  }, [cartDropdownOpen])

  return (
    <div
      ref={dropdownRef}
      className="relative z-50 flex h-full items-center"
      onMouseEnter={() => {
        cancelTimer()
        setCartDropdownOpen(true)
      }}
      onMouseLeave={() => {
        if (!dropdownRef.current?.contains(document.activeElement)) close()
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close()
      }}
      onFocus={cancelTimer}
    >
      <CartLink count={totalItems} />
      <Transition
        show={cartDropdownOpen}
        as={Fragment}
        enter="motion-safe:transition-opacity motion-safe:duration-150"
        enterFrom="motion-safe:opacity-0"
        enterTo="opacity-100"
        leave="motion-safe:transition-opacity motion-safe:duration-150"
        leaveFrom="opacity-100"
        leaveTo="motion-safe:opacity-0"
      >
        <div
          className="absolute right-0 top-full hidden w-[420px] border border-mist bg-paper text-ink small:block"
          data-cart-preview={cartDropdownOpen || undefined}
          data-testid="nav-cart-dropdown"
        >
          <div className="mb-5 flex items-center justify-between border-b border-mist px-5 py-4">
            <p className="editorial-heading text-storefront-mobile-heading">Cart</p>
            <span className="text-storefront-small text-ink-muted">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </span>
          </div>
          {cartState && cartState.items?.length ? (
            <>
              <div className="grid max-h-[402px] grid-cols-1 gap-y-6 overflow-y-auto px-5 py-1">
                {[...cartState.items]
                  .sort((a, b) => {
                    return (a.created_at ?? "") > (b.created_at ?? "")
                      ? -1
                      : 1
                  })
                  .map((item) => (
                    <div
                      className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-4"
                      key={item.id}
                      data-testid="cart-item"
                    >
                      <LocalizedClientLink
                        href={`/products/${item.product_handle}`}
                        className="w-24"
                        aria-label={item.product_title || item.title}
                      >
                        <Thumbnail
                          thumbnail={item.thumbnail}
                          images={item.variant?.product?.images}
                          size="square"
                          alt=""
                        />
                      </LocalizedClientLink>
                      <div className="flex flex-col justify-between flex-1">
                        <div className="flex flex-col flex-1">
                          <div className="flex items-start justify-between">
                            <div className="mr-4 flex min-w-0 flex-col gap-1">
                              <p className="font-serif text-storefront-card">
                                <LocalizedClientLink
                                  href={`/products/${item.product_handle}`}
                                  className="hover:underline hover:underline-offset-4"
                                  data-testid="product-link"
                                >
                                  {item.title}
                                </LocalizedClientLink>
                              </p>
                              <LineItemOptions
                                variant={item.variant}
                                data-testid="cart-item-variant"
                                data-value={item.variant}
                              />
                              <SubscriptionLineLabel
                                item={item}
                                className="block"
                              />
                              <span
                                className="label-eyebrow"
                                data-testid="cart-item-quantity"
                                data-value={item.quantity}
                              >
                                Quantity: {item.quantity}
                              </span>
                            </div>
                            <div className="flex shrink-0 justify-end">
                              <LineItemPrice
                                item={item}
                                style="tight"
                                currencyCode={cartState.currency_code}
                              />
                            </div>
                          </div>
                        </div>
                        <DeleteButton
                          id={item.id}
                          itemName={getCartItemName(item)}
                          className="mt-1"
                          data-testid="cart-item-remove-button"
                        >
                          Remove
                        </DeleteButton>
                      </div>
                    </div>
                  ))}
              </div>
              <div className="mt-5 flex flex-col gap-y-4 border-t border-mist p-5 text-storefront-small">
                <ShippingPriceNudge
                  variant="inline"
                  cart={cartState}
                  shippingOptions={shippingOptions}
                />
                <div className="flex items-center justify-between">
                  <span className="text-ink font-medium">
                    Subtotal{" "}
                    <span className="font-normal text-ink-muted">(excl. taxes)</span>
                  </span>
                  <span
                    className="text-sm text-ink tabular-nums"
                    data-testid="cart-subtotal"
                    data-value={subtotal}
                  >
                    {convertToLocale({
                      amount: subtotal,
                      currency_code: cartState.currency_code,
                    })}
                  </span>
                </div>
                <LocalizedClientLink href="/cart" className="btn-ink w-full" data-testid="go-to-cart-button">
                  Go to cart
                </LocalizedClientLink>
              </div>
            </>
          ) : (
            <div>
              <div className="flex py-16 flex-col gap-y-4 items-center justify-center">
                <span className="text-sm text-ink-soft">Your shopping bag is empty.</span>
                <LocalizedClientLink href="/#lineup" className="btn-secondary" onClick={close}>
                  Explore products
                </LocalizedClientLink>
              </div>
            </div>
          )}
        </div>
      </Transition>
    </div>
  )
}

export default CartDropdown
