"use client"

import { features } from "@/lib/features"
import { checkSpendingLimit } from "@/lib/util/check-spending-limit"
import PaymentButton from "@/modules/checkout/components/payment-button"
import Button from "@/modules/common/components/button"
import { B2BCart, B2BCustomer } from "@/types"

const Review = ({
  cart,
  customer,
}: {
  cart: B2BCart
  customer: B2BCustomer | null
}) => {
  const spendLimitExceeded =
    features.approvals && checkSpendingLimit(cart, customer)

  return (
    <div className="flex flex-col gap-y-2">
      {spendLimitExceeded ? (
        <>
          <div className="border-l-2 border-ink pl-3" role="status">
            <p className="text-ink text-storefront-small">
              This order exceeds your spending limit.
              <br />
              Please contact your manager for approval.
            </p>
          </div>
          <Button className="w-full" disabled>
            Place order
          </Button>
        </>
      ) : (
        <PaymentButton cart={cart} data-testid="submit-order-button" />
      )}
    </div>
  )
}

export default Review
