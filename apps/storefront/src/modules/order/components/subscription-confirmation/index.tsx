import { retrieveOrderSubscription } from "@lib/data/subscriptions"
import {
  buildSubscriptionConfirmationCopy,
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

  const itemCadence = getItemCadence(item)
  const effectiveCadence = subscription
    ? {
        frequency_interval: subscription.frequency_interval,
        frequency_value: subscription.frequency_value,
      }
    : itemCadence
  const nextDate =
    formatRenewalDate(
      subscription?.effective_next_renewal_at ?? subscription?.next_renewal_at
    ) ??
    (effectiveCadence
      ? formatRenewalDate(
          deriveFirstRenewalDate(new Date(order.created_at), effectiveCadence)
        )
      : null)

  const starterToRefill =
    item.variant?.sku === "GR-CM-T30" ||
    item.variant?.sku === "GR-HJ-T30" ||
    Boolean(
      item.variant_title?.includes("Tin") &&
        subscription?.variant_title?.includes("30g Refill") &&
        !subscription.variant_title.includes("Tin")
    )

  return (
    <section
      className="flex flex-col gap-3 bg-paper-deep p-5 small:p-6 text-ink"
      data-testid="subscription-confirmation"
    >
      <p className="editorial-heading text-storefront-mobile-heading">Your subscription is set up.</p>
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        {buildSubscriptionConfirmationCopy({
          cadence: effectiveCadence,
          nextDate,
          starterToRefill,
        })}
      </p>
      <LocalizedClientLink
        href={
          subscription
            ? `/account/subscriptions/${subscription.id}`
            : "/account/subscriptions"
        }
        className="btn-ink w-fit"
        data-testid="manage-subscription-link"
      >
        Manage subscription
      </LocalizedClientLink>
    </section>
  )
}
