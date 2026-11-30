import {
  getSubscriptionDisplayState,
  subscriptionStateLabel,
  type SubscriptionDisplayState,
} from "@lib/util/subscriptions"
import type { SubscriptionSummary } from "@lib/util/subscription-types"
import { clx } from "@modules/common/components/ui"

const TONES: Record<SubscriptionDisplayState, string> = {
  active: "text-ink",
  paused: "text-ink-muted",
  past_due: "text-ember",
  cancellation_requested: "text-ink",
  cancelled: "text-ink-muted",
}

export default function StateBadge({
  subscription,
}: {
  subscription: Pick<SubscriptionSummary, "status" | "active_cancellation_case">
}) {
  const state = getSubscriptionDisplayState(subscription)

  return (
    <span
      className={clx(
        "inline-flex items-center bg-paper-deep px-2.5 py-1 text-storefront-small",
        TONES[state]
      )}
      data-testid="subscription-state"
    >
      {subscriptionStateLabel(state)}
    </span>
  )
}
