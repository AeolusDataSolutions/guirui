"use client"

import { companyAccess } from "@/lib/util/company-status"
import { features } from "@/lib/features"
import { useTranslations } from "next-intl"
import { useCart } from "@/lib/context/cart-context"
import { checkSpendingLimit } from "@/lib/util/check-spending-limit"
import { getCheckoutStep } from "@/lib/util/get-checkout-step"
import { convertToLocale } from "@/lib/util/money"
import AppliedPromotions from "@/modules/cart/components/applied-promotions"
import ApprovalStatusBanner from "@/modules/cart/components/approval-status-banner"
import ItemsTemplate from "@/modules/cart/templates/items"
import Button from "@/modules/common/components/button"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import ShoppingBag from "@/modules/common/icons/shopping-bag"
import { B2BCustomer } from "@/types"
import { ExclamationCircle, LockClosedSolidMini } from "@medusajs/icons"
import { Drawer, Text } from "@medusajs/ui"
import { usePathname } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

type CartDrawerProps = {
  customer: B2BCustomer | null
}

const CartDrawer = ({ customer }: CartDrawerProps) => {
  const t = useTranslations("Layout")
  const access = companyAccess(customer)
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [previousPath, setPreviousPath] = useState(pathname)
  if (previousPath !== pathname) {
    setPreviousPath(pathname)
    setIsOpen(false)
  }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelTimer = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  const onOpenChange = (open: boolean) => {
    cancelTimer()
    setIsOpen(open)
  }

  const { cart } = useCart()

  const items = cart?.items || []
  const promotions = cart?.promotions || []

  const totalItems =
    items?.reduce((acc, item) => {
      return acc + item.quantity
    }, 0) || 0

  const subtotal = useMemo(() => cart?.item_subtotal ?? 0, [cart])

  const spendLimitExceeded = useMemo(
    () => features.approvals && checkSpendingLimit(cart, customer),
    [cart, customer]
  )

  const previousTotal = useRef(totalItems)
  useEffect(() => {
    const changed = previousTotal.current !== totalItems
    previousTotal.current = totalItems

    if (
      changed &&
      !isOpen &&
      !pathname.includes("/cart") &&
      !pathname.includes("/account")
    ) {
      const openTimer = setTimeout(() => {
        setIsOpen(true)
        timer.current = setTimeout(() => setIsOpen(false), 5000)
      }, 0)
      return () => clearTimeout(openTimer)
    }
  }, [isOpen, pathname, totalItems])

  useEffect(() => cancelTimer, [pathname])

  const checkoutStep = cart ? getCheckoutStep(cart) : undefined
  const checkoutPath = customer
    ? checkoutStep
      ? `/checkout?step=${checkoutStep}`
      : "/checkout"
    : "/account"

  return (
    <>
      {isOpen && (
        <div className="fixed inset-[-2rem] z-10 backdrop-blur-sm p-0" />
      )}
      <Drawer open={isOpen} onOpenChange={onOpenChange}>
        <Drawer.Trigger asChild>
          <button
            aria-label={t("cart")}
            className="transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden outline-none txt-compact-small-plus gap-x-1.5 px-3 py-1.5 rounded-full hover:bg-neutral-100"
          >
            <ShoppingBag />
            <span className="text-sm font-normal hidden small:inline-block">
              {access === "approved" && cart && items.length > 0
                ? convertToLocale({
                    amount: subtotal,
                    currency_code: cart.currency_code,
                  })
                : t("cart")}
            </span>
            <div className="bg-matcha-dark text-paper text-xs px-1.5 py-px rounded-full">
              {totalItems}
            </div>
          </button>
        </Drawer.Trigger>
        <Drawer.Content
          className="z-50 rounded-none m-0 p-0 inset-y-0 sm:right-0"
          onMouseEnter={cancelTimer}
        >
          <Drawer.Header className="flex self-center">
            <Drawer.Title>
              {totalItems > 0
                ? t("cartItems", { count: totalItems })
                : t("emptyCart")}
            </Drawer.Title>
          </Drawer.Header>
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
          <div className="flex flex-col gap-y-4 h-full self-stretch justify-between overflow-auto">
            {cart && cart.items && (
              <>
                <ItemsTemplate
                  cart={cart}
                  access={access}
                  showBorders={false}
                  showTotal={false}
                />
                <div className="flex flex-col gap-y-3 w-full p-4">
                  {access === "approved" && (
                    <div className="flex justify-between">
                      <Text>{t("subtotal")}</Text>
                      <Text>
                        {convertToLocale({
                          amount: subtotal,
                          currency_code: cart?.currency_code,
                        })}
                      </Text>
                    </div>
                  )}
                  <div className="flex flex-col gap-y-2">
                    <LocalizedClientLink href="/cart">
                      <Button
                        variant="secondary"
                        className="w-full"
                        size="large"
                      >
                        {t("viewCart")}
                      </Button>
                    </LocalizedClientLink>
                    {access === "approved" && (
                      <LocalizedClientLink href={checkoutPath}>
                        <Button
                          className="w-full"
                          size="large"
                          disabled={totalItems === 0 || spendLimitExceeded}
                        >
                          <LockClosedSolidMini />
                          {customer
                            ? spendLimitExceeded
                              ? t("spendingLimitExceeded")
                              : t("secureCheckout")
                            : t("logInToCheckout")}
                        </Button>
                      </LocalizedClientLink>
                    )}
                    {spendLimitExceeded && (
                      <div className="flex items-center gap-x-2 bg-neutral-100 p-3 rounded-md shadow-borders-base">
                        <ExclamationCircle className="text-orange-500 w-fit overflow-visible" />
                        <p className="text-neutral-950 text-xs">
                          {t("spendingLimitNotice")}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </Drawer.Content>
      </Drawer>
    </>
  )
}

export default CartDrawer
