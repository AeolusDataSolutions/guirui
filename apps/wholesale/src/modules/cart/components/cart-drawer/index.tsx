"use client"

import { companyAccess } from "@/lib/util/company-status"
import { features } from "@/lib/features"
import { useTranslations } from "next-intl"
import { useCart } from "@/lib/context/cart-context"
import { useSession } from "@/lib/context/session-context"
import { checkSpendingLimit } from "@/lib/util/check-spending-limit"
import { getCartItemCount } from "@/lib/util/get-cart-item-count"
import { getCheckoutStep } from "@/lib/util/get-checkout-step"
import { convertToLocale } from "@/lib/util/money"
import { canRepeat } from "@/lib/util/standing-order"
import AppliedPromotions from "@/modules/cart/components/applied-promotions"
import ApprovalStatusBanner from "@/modules/cart/components/approval-status-banner"
import ItemsTemplate from "@/modules/cart/templates/items"
import Button from "@/modules/common/components/button"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import RepeatOrder from "@/modules/standing-orders/components/repeat-order"
import { B2BCustomer } from "@/types"
import { LockClosedSolidMini, ShoppingBag, XMark } from "@medusajs/icons"
import { Drawer, IconButton, Kbd, Text } from "@medusajs/ui"
import { usePathname } from "next/navigation"
import { useEffect, useId, useMemo, useState } from "react"

type CartDrawerProps = {
  customer: B2BCustomer | null
}

const CartUpdateStatus = ({
  className,
  message,
}: {
  className: string
  message: string | null
}) => (
  <div role="status" aria-live="polite" aria-atomic="true" className={className}>
    {message && (
      <p className="bg-ink px-4 py-2 text-storefront-small text-paper shadow-md">
        {message}
      </p>
    )}
  </div>
)

const CartDrawer = ({ customer }: CartDrawerProps) => {
  const t = useTranslations("Layout")
  const access = companyAccess(customer)
  const pathname = usePathname()
  const checkoutReasonId = useId()
  const { cart } = useCart()
  const { cart: confirmedCart } = useSession()
  const confirmedCount = getCartItemCount(confirmedCart?.items)
  const totalItems = getCartItemCount(cart?.items)
  const [isOpen, setIsOpen] = useState(false)
  const [previousPath, setPreviousPath] = useState(pathname)
  const [previousCount, setPreviousCount] = useState(confirmedCount)
  const [cartUpdate, setCartUpdate] = useState<{
    count: number
    inDrawer: boolean
  } | null>(null)

  const pathChanged = previousPath !== pathname
  if (pathChanged) {
    setPreviousPath(pathname)
    setIsOpen(false)
    setCartUpdate(null)
  }
  if (previousCount !== confirmedCount) {
    setPreviousCount(confirmedCount)
    setCartUpdate({ count: confirmedCount, inDrawer: isOpen && !pathChanged })
  }

  const onOpenChange = (open: boolean) => {
    setIsOpen(open)
    setCartUpdate(null)
  }

  useEffect(() => {
    if (!cartUpdate) return
    const timeout = setTimeout(() => {
      setCartUpdate((current) => current === cartUpdate ? null : current)
    }, 4000)
    return () => clearTimeout(timeout)
  }, [cartUpdate])

  const promotions = cart?.promotions || []
  const subtotal = useMemo(() => cart?.item_subtotal ?? 0, [cart])
  const discount = cart?.discount_total ?? 0
  const spendLimitExceeded = useMemo(
    () => features.approvals && checkSpendingLimit(cart, customer),
    [cart, customer]
  )
  const checkoutUnavailable = totalItems === 0 || spendLimitExceeded
  const checkoutLabel = customer ? t("secureCheckout") : t("logInToCheckout")
  const checkoutStep = cart ? getCheckoutStep(cart) : undefined
  const checkoutPath = customer
    ? checkoutStep
      ? `/checkout?step=${checkoutStep}`
      : "/checkout"
    : "/account"
  const updateMessage = cartUpdate && t("cartUpdated", { count: cartUpdate.count })

  return (
    <>
      <CartUpdateStatus
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-end"
        message={cartUpdate?.inDrawer ? null : updateMessage}
      />
      {isOpen && (
        <div className="fixed inset-[-2rem] z-10 backdrop-blur-sm p-0" />
      )}
      <Drawer open={isOpen} onOpenChange={onOpenChange}>
        <Drawer.Trigger asChild>
          <button
            type="button"
            aria-label={`${t("cart")} · ${t("cartItems", { count: totalItems })}`}
            title={
              access === "approved" && cart?.items?.length
                ? convertToLocale({ amount: subtotal, currency_code: cart.currency_code })
                : t("cart")
            }
            className="nav-icon gap-1.5"
          >
            <ShoppingBag className="size-5" aria-hidden="true" />
            <span className="text-xs tabular-nums" aria-hidden="true">{totalItems}</span>
          </button>
        </Drawer.Trigger>
        <Drawer.Content
          className="z-50 rounded-none m-0 p-0 inset-y-0 sm:right-0"
          aria-describedby={undefined}
        >
          <div className="border-ui-border-base flex items-start justify-between gap-x-4 border-b px-6 py-4">
            <Drawer.Title className="self-center">
              {totalItems > 0
                ? t("cartItems", { count: totalItems })
                : t("emptyCart")}
            </Drawer.Title>
            <div className="flex items-center gap-x-2">
              <Kbd aria-hidden="true">{t("escapeKey")}</Kbd>
              <Drawer.Close asChild>
                <IconButton
                  type="button"
                  size="small"
                  variant="transparent"
                  aria-label={t("closeCart")}
                >
                  <XMark aria-hidden="true" />
                </IconButton>
              </Drawer.Close>
            </div>
          </div>
          {/* The modal hides the page's live region from assistive technology while open. */}
          <CartUpdateStatus
            className="flex justify-end"
            message={cartUpdate?.inDrawer ? updateMessage : null}
          />
          {features.approvals &&
            cart?.approvals &&
            cart.approvals.length > 0 && (
              <div className="p-4">
                <ApprovalStatusBanner cart={cart} />
              </div>
            )}
          {access === "approved" && promotions.length > 0 && (
            <div className="p-4">
              <AppliedPromotions promotions={promotions} />
            </div>
          )}
          <div className="flex flex-col gap-y-4 h-full self-stretch overflow-auto">
            {cart?.items && (
              <ItemsTemplate
                cart={cart}
                access={access}
                showBorders={false}
                showTotal={false}
              />
            )}
            {(cart?.items || access === "approved") && (
              <div className="mt-auto flex flex-col gap-y-3 w-full p-4">
                {access === "approved" && cart?.items && (
                  <div className="flex justify-between">
                    <Text>{t("subtotal")}</Text>
                    <Text>
                      {convertToLocale({
                        amount: subtotal,
                        currency_code: cart.currency_code,
                      })}
                    </Text>
                  </div>
                )}
                {access === "approved" && cart?.items && discount > 0 && (
                  <>
                    <div className="flex justify-between">
                      <Text>{t("discount")}</Text>
                      <Text data-testid="drawer-discount">
                        -{" "}
                        {convertToLocale({
                          amount: discount,
                          currency_code: cart.currency_code,
                        })}
                      </Text>
                    </div>
                    <div className="flex justify-between font-medium">
                      <Text>{t("estimatedTotal")}</Text>
                      <Text data-testid="drawer-estimated-total">
                        {convertToLocale({
                          amount: Math.max(0, subtotal - discount),
                          currency_code: cart.currency_code,
                        })}
                      </Text>
                    </div>
                  </>
                )}
                {cart && canRepeat(cart, access) && (
                  <div className="border-t border-mist pt-3">
                    <RepeatOrder cart={cart} />
                  </div>
                )}
                <div className="flex flex-col gap-y-2">
                  {cart?.items && (
                    <LocalizedClientLink href="/cart" className="btn-secondary w-full">
                      {t("viewCart")}
                    </LocalizedClientLink>
                  )}
                  {access === "approved" &&
                    (checkoutUnavailable ? (
                      <Button
                        type="button"
                        className="w-full"
                        size="large"
                        disabled
                        aria-describedby={checkoutReasonId}
                      >
                        <LockClosedSolidMini aria-hidden="true" />
                        {spendLimitExceeded ? t("spendingLimitExceeded") : checkoutLabel}
                      </Button>
                    ) : (
                      <LocalizedClientLink href={checkoutPath} className="btn-ink w-full">
                        <LockClosedSolidMini aria-hidden="true" />
                        {checkoutLabel}
                      </LocalizedClientLink>
                    ))}
                  {spendLimitExceeded ? (
                    <div className="border-l-2 border-ink pl-3" role="status">
                      <p id={checkoutReasonId} className="text-ink text-storefront-small">
                        {t("spendingLimitNotice")}
                      </p>
                    </div>
                  ) : (
                    access === "approved" && totalItems === 0 && (
                      <p id={checkoutReasonId} className="text-ink text-storefront-small">
                        {t("emptyCartCheckout")}
                      </p>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </Drawer.Content>
      </Drawer>
    </>
  )
}

export default CartDrawer
