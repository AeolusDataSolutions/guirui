import { retrieveOrderSubscription } from "@lib/data/subscriptions"
import {
  deriveFirstRenewalDate,
  formatRenewalDate,
  getItemCadence,
  getSubscriptionItems,
  isSubscriptionsEnabled,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type SubscriptionConfirmationProps = {
  order: HttpTypes.StoreOrder
  /** From the redirect after subscribing. Untrusted: validated on lookup. */
  subscriptionId: string | null
}

/**
 * Shown on the confirmation page for a subscription order. The renewal date
 * comes from the subscription itself; if that cannot be read it is worked out
 * from the order date and cadence, and left out when neither is possible.
 */
export default async function SubscriptionConfirmation({
  order,
  subscriptionId,
}: SubscriptionConfirmationProps) {
  if (!isSubscriptionsEnabled()) {
    return null
  }

  const [item] = getSubscriptionItems(order.items)
  if (!item) {
    return null
  }

  const subscription = await retrieveOrderSubscription({
    displayId: typeof order.display_id === "number" ? order.display_id : null,
    subscriptionId,
  }).catch(() => null)

  const cadence = getItemCadence(item)
  const nextDate =
    formatRenewalDate(
      subscription?.effective_next_renewal_at ?? subscription?.next_renewal_at
    ) ??
    (cadence
      ? formatRenewalDate(
          deriveFirstRenewalDate(new Date(order.created_at), cadence)
        )
      : null)

  return (
    <section
      className="flex flex-col gap-3 bg-matcha-pale/70 border border-matcha/30 p-5 small:p-6"
      data-testid="subscription-confirmation"
    >
      <p className="editorial-heading text-xl">Your subscription is set up.</p>
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        {nextDate ? `Next delivery on ${nextDate}. ` : ""}
        Manage it in your account.
      </p>
      <LocalizedClientLink
        href={
          subscription
            ? `/account/subscriptions/${subscription.id}`
            : "/account/subscriptions"
        }
        className="btn-matcha w-fit"
        data-testid="manage-subscription-link"
      >
        Manage subscription
      </LocalizedClientLink>
    </section>
  )
}
