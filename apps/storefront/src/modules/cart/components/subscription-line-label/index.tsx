import {
  formatCadence,
  getItemCadence,
  isSubscriptionItem,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"

type SubscriptionLineLabelProps = {
  item: Pick<HttpTypes.StoreCartLineItem, "metadata">
  className?: string
  /** Set false when an adjacent cadence selector already displays the frequency. */
  showCadence?: boolean
}

/** "Subscription · Every 8 weeks" under a subscription line, nothing otherwise. */
export default function SubscriptionLineLabel({
  item,
  className,
  showCadence = true,
}: SubscriptionLineLabelProps) {
  if (!isSubscriptionItem(item)) {
    return null
  }

  const cadence = showCadence ? getItemCadence(item) : null

  return (
    <span
      className={
        className ??
        "text-matcha mt-1 block text-storefront-small"
      }
      data-testid="subscription-line-label"
    >
      Subscription{cadence ? ` · ${formatCadence(cadence)}` : ""}
    </span>
  )
}
