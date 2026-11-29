import {
  getSubscriptionDisplayState,
  subscriptionStateLabel,
  type SubscriptionDisplayState,
} from "@lib/util/subscriptions"
import type { SubscriptionSummary } from "@lib/util/subscription-types"
import { clx } from "@modules/common/components/ui"

const TONES: Record<SubscriptionDisplayState, string> = {
  active: "bg-matcha text-paper-light border-matcha",
  paused: "bg-paper-deep text-ink border-mist-strong",
  past_due: "bg-ember text-paper-light border-ember",
  cancellation_requested: "bg-paper text-ink border-ink",
  cancelled: "bg-paper text-ink-muted border-mist-strong",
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
