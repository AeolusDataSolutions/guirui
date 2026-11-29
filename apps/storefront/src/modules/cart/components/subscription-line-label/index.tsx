import {
  formatCadence,
  getItemCadence,
  isSubscriptionItem,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"

type SubscriptionLineLabelProps = {
  item: Pick<HttpTypes.StoreCartLineItem, "metadata">
  className?: string
}

/** "Subscription · Every 8 weeks" under a subscription line, nothing otherwise. */
export default function SubscriptionLineLabel({
  item,
  className,
}: SubscriptionLineLabelProps) {
  if (!isSubscriptionItem(item)) {
    return null
  }

  const cadence = getItemCadence(item)

  return (
    <span
      className={
        className ??
        "font-mono text-[11px] uppercase tracking-[0.12em] text-matcha mt-1 block"
      }
      data-testid="subscription-line-label"
    >
      Subscription{cadence ? ` · ${formatCadence(cadence)}` : ""}
    </span>
  )
}
