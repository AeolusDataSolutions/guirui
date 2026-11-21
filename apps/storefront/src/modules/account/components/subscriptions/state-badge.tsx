import {
  getSubscriptionDisplayState,
  subscriptionStateLabel,
  type SubscriptionDisplayState,
} from "@lib/util/subscriptions"
import type { SubscriptionSummary } from "@lib/util/subscription-types"
import { clx } from "@modules/common/components/ui"

const TONES: Record<SubscriptionDisplayState, string> = {
  active: "bg-matcha text-paper border-matcha",
  paused: "bg-paper-deep text-ink border-ink",
  past_due: "bg-rose-600 text-paper border-rose-600",
  cancellation_requested: "bg-paper text-ink border-ink",
  cancelled: "bg-paper text-ink-muted border-ink-muted",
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
        "inline-flex items-center border-rule px-2 py-1 font-mono text-[11px] uppercase tracking-label",
        TONES[state]
      )}
      data-testid="subscription-state"
    >
      {subscriptionStateLabel(state)}
    </span>
  )
}
