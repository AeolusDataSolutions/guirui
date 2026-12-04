import type { HttpTypes } from "@medusajs/types"
import { features } from "@/lib/features"
import { listCartShippingMethods } from "@/lib/data/fulfillment"
import ApprovalStatusBanner from "@/modules/cart/components/approval-status-banner"
import SignInPrompt from "@/modules/cart/components/sign-in-prompt"
import BillingAddress from "@/modules/checkout/components/billing-address"
import Company from "@/modules/checkout/components/company"
import ContactDetails from "@/modules/checkout/components/contact-details"
import Payment from "@/modules/checkout/components/payment"
import Shipping from "@/modules/checkout/components/shipping"
import ShippingAddress from "@/modules/checkout/components/shipping-address"
import Button from "@/modules/common/components/button"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import UTurnArrowRight from "@/modules/common/icons/u-turn-arrow-right"
import { ApprovalStatusType, B2BCart, B2BCustomer } from "@/types"
import { getTranslations } from "next-intl/server"

export default async function CheckoutForm({
  cart,
  customer,
  paymentMethods,
}: {
  cart: B2BCart | null
  customer: B2BCustomer | null
  paymentMethods: HttpTypes.StorePaymentProvider[]
}) {
  if (!cart) {
    return null
  }

  const [shippingMethods, t] = await Promise.all([
    listCartShippingMethods(cart.id),
    getTranslations("Layout"),
  ])
  const requiresApproval =
    features.approvals &&
    (cart.company?.approval_settings?.requires_admin_approval ||
      cart.company?.approval_settings?.requires_sales_manager_approval)

  if (!shippingMethods) {
    return null
  }

  return (
    <div>
      <div className="w-full grid grid-cols-1 gap-y-4">
        <LocalizedClientLink
          className="flex w-fit items-baseline gap-2 text-sm text-ink-muted hover:text-ink"
          href="/cart"
        >
          <Button variant="secondary">
            <UTurnArrowRight />
            {t("backToCart")}
          </Button>
        </LocalizedClientLink>

        {!customer ? <SignInPrompt /> : null}

        {features.approvals &&
          cart.approval_status &&
          cart.approval_status.status !== ApprovalStatusType.APPROVED && (
            <ApprovalStatusBanner cart={cart} />
          )}

        {cart?.company && <Company cart={cart} />}

        <ShippingAddress cart={cart} customer={customer} />

        <BillingAddress cart={cart} />

        <Shipping cart={cart} availableShippingMethods={shippingMethods} />

        <ContactDetails cart={cart} customer={customer} />

        {(customer?.employee?.is_admin &&
          cart.approval_status?.status === ApprovalStatusType.APPROVED) ||
        !requiresApproval ? (
          <Payment
            cart={cart}
            availablePaymentMethods={paymentMethods}
          />
        ) : null}
      </div>
    </div>
  )
}
