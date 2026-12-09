import {
  describeCartIssue,
  isSubscriptionCart,
  validateSubscriptionCart,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"

/**
 * Explains why a subscription cart cannot be checked out. Subscriptions are
 * checked out on their own, so an invalid cart (other items, quantity above
 * one) is spelled out here and blocks checkout in the summary. A valid
 * subscription cart renders nothing.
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

  if (!issue) {
    return null
  }

  return (
    <p
      className="bg-ember/10 border border-ember/30 text-ember px-4 py-3 font-sans text-sm leading-relaxed"
      role="alert"
      data-testid="subscription-cart-note"
    >
      {describeCartIssue(issue)}
    </p>
  )
}
