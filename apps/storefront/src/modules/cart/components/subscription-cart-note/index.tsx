import {
  describeCartIssue,
  isSubscriptionCart,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"

/**
 * Explains how a subscription is bought. A subscription is checked out on its
 * own, so an invalid cart (other items, quantity above one) is spelled out
 * here and blocks checkout in the summary.
 */
export default function SubscriptionCartNote({
  cart,
}: {
  cart: HttpTypes.StoreCart
}) {
  if (!isSubscriptionCart(cart)) {
    return null
  }

  const issue = validateSubscriptionCart(cart)

  return (
    <p
      className={
        issue ? "txt-medium text-rose-500" : "txt-medium text-ui-fg-subtle"
      }
      role={issue ? "alert" : undefined}
      data-testid="subscription-cart-note"
    >
      {issue
        ? describeCartIssue(issue)
        : "A subscription is checked out on its own."}
    </p>
  )
}
