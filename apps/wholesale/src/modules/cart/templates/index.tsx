"use client"

import { companyAccess } from "@/lib/util/company-status"
import { useTranslations } from "next-intl"
import { features } from "@/lib/features"
import { useCart } from "@/lib/context/cart-context"
import { checkSpendingLimit } from "@/lib/util/check-spending-limit"
import ApprovalStatusBanner from "@/modules/cart/components/approval-status-banner"
import EmptyCartMessage from "@/modules/cart/components/empty-cart-message"
import SignInPrompt from "@/modules/cart/components/sign-in-prompt"
import ItemsTemplate from "@/modules/cart/templates/items"
import Summary from "@/modules/cart/templates/summary"
import { B2BCustomer } from "@/types/global"
import { useMemo, type ReactNode } from "react"

const CartTemplate = ({
  customer,
  children,
}: {
  customer: B2BCustomer | null
  children?: ReactNode
}) => {
  const t = useTranslations()
  const access = companyAccess(customer)
  const { cart } = useCart()

  const spendLimitExceeded = useMemo(
    () => features.approvals && checkSpendingLimit(cart, customer),
    [cart, customer]
  )

  const totalItems = useMemo(
    () => cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0,
    [cart?.items]
  )

  return (
    <div className="bg-paper py-16 small:py-24">
      <div className="content-container" data-testid="cart-container">
        {access === "pending" && (
          <p className="text-ink-muted">{t("Price.under_review")}</p>
        )}
        {(access === "suspended" || access === "rejected") && (
          <p className="text-ink-muted">{t("Price.inactive")}</p>
        )}
        {cart?.items?.length ? (
          <div>
            <div className="flex flex-col gap-y-8">
              <h1 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
                {t("Layout.cartItems", { count: totalItems })}
              </h1>
              <div className="grid grid-cols-1 items-start gap-x-12 gap-y-12 small:grid-cols-[1fr_380px] medium:gap-x-20">
                <div className="flex flex-col gap-y-6">
                  {!customer && <SignInPrompt />}
                  {features.approvals &&
                    cart?.approvals &&
                    cart.approvals.length > 0 && (
                      <ApprovalStatusBanner cart={cart} />
                    )}
                  <ItemsTemplate cart={cart} access={access} />
                </div>
                <div className="relative">
                  <div className="flex flex-col gap-y-8 small:sticky small:top-24">
                    {access === "approved" && cart.region && (
                      <Summary
                        customer={customer}
                        spendLimitExceeded={spendLimitExceeded}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <EmptyCartMessage />
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export default CartTemplate
