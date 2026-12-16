"use client"

import { features } from "@/lib/features"
import { useCart } from "@/lib/context/cart-context"
import { getCheckoutStep } from "@/lib/util/get-checkout-step"
import { canRepeat } from "@/lib/util/standing-order"
import { companyAccess } from "@/lib/util/company-status"
import CartToCsvButton from "@/modules/cart/components/cart-to-csv-button"
import CartTotals from "@/modules/cart/components/cart-totals"
import PromotionCode from "@/modules/checkout/components/promotion-code"
import Button from "@/modules/common/components/button"
import Divider from "@/modules/common/components/divider"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { RequestQuoteConfirmation } from "@/modules/quotes/components/request-quote-confirmation"
import { RequestQuotePrompt } from "@/modules/quotes/components/request-quote-prompt"
import RepeatOrder from "@/modules/standing-orders/components/repeat-order"
import { B2BCustomer } from "@/types"
import { ApprovalStatusType } from "@/types/approval"

type SummaryProps = {
  customer: B2BCustomer | null
  spendLimitExceeded: boolean
}

const Summary = ({ customer, spendLimitExceeded }: SummaryProps) => {
  const { handleEmptyCart, cart } = useCart()

  if (!cart) return null

  const checkoutStep = getCheckoutStep(cart)
  const checkoutPath = checkoutStep
    ? `/checkout?step=${checkoutStep}`
    : "/checkout"

  const checkoutButtonLink = customer ? checkoutPath : "/account"

  const isPendingApproval =
    features.approvals &&
    cart.approvals?.some(
      (approval) => approval?.status === ApprovalStatusType.PENDING
    )

  return (
    <div className="flex flex-col gap-y-5 bg-paper-deep p-6 small:p-8">
      <CartTotals variant="compact" />
      <Divider className="my-0" />
      <PromotionCode cart={cart} />
      <Divider className="my-0" />
      {spendLimitExceeded && (
        <div className="border-l-2 border-ink pl-3" role="status">
          <p className="text-ink text-storefront-small">
            This order exceeds your spending limit.
            <br />
            Please contact your manager for approval.
          </p>
        </div>
      )}
      {canRepeat(cart, companyAccess(customer)) && (
        <>
          <RepeatOrder cart={cart} />
          <Divider className="my-0" />
        </>
      )}
      <LocalizedClientLink
        href={checkoutButtonLink}
        data-testid="checkout-button"
      >
        <Button
          className="w-full"
          disabled={spendLimitExceeded}
        >
          {customer
            ? spendLimitExceeded
              ? "Spending limit exceeded"
              : "Checkout"
            : "Log in to Checkout"}
        </Button>
      </LocalizedClientLink>
      {features.quotes && customer && (
        <RequestQuoteConfirmation>
          <Button
            className="w-full"
            variant="secondary"
            disabled={isPendingApproval}
          >
            Request quote
          </Button>
        </RequestQuoteConfirmation>
      )}
      {features.quotes && !customer && (
        <RequestQuotePrompt>
          <Button
            className="w-full"
            variant="secondary"
            disabled={isPendingApproval}
          >
            Request quote
          </Button>
        </RequestQuotePrompt>
      )}
      <CartToCsvButton cart={cart} />
      <Button
        onClick={handleEmptyCart}
        className="w-full"
        variant="secondary"
        disabled={isPendingApproval}
      >
        Empty cart
      </Button>
    </div>
  )
}

export default Summary
