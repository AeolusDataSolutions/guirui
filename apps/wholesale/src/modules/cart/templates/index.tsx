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
import { Heading } from "@medusajs/ui"
import { useMemo } from "react"

const CartTemplate = ({
  customer,
  faireUrl,
}: {
  customer: B2BCustomer | null
  faireUrl?: string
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
    <div className="small:py-12 py-6 bg-paper">
      <div className="content-container" data-testid="cart-container">
        {access === "pending" && (
          <p className="text-ink-muted">{t("Price.under_review")}</p>
        )}
        {(access === "suspended" || access === "rejected") && (
          <p className="text-ink-muted">{t("Price.inactive")}</p>
        )}
        {cart?.items?.length ? (
          <div>
            <div className="flex flex-col py-6 gap-y-6">
              <div className="pb-3 flex items-center">
                <Heading className="text-neutral-950">
                  {t("Layout.cartItems", { count: totalItems })}
                </Heading>
              </div>
              <div className="grid grid-cols-1 small:grid-cols-[1fr_360px] gap-2">
                <div className="flex flex-col gap-y-2">
                  {!customer && <SignInPrompt />}
                  {features.approvals &&
                    cart?.approvals &&
                    cart.approvals.length > 0 && (
                      <ApprovalStatusBanner cart={cart} />
                    )}
                  <ItemsTemplate cart={cart} access={access} />
                </div>
                <div className="relative">
                  <div className="flex flex-col gap-y-8 sticky top-20">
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
        {faireUrl && (
          <a href={faireUrl} className="inline-block py-4 text-sm underline">
            {t("Layout.faire")}
          </a>
        )}
      </div>
    </div>
  )
}

export default CartTemplate
