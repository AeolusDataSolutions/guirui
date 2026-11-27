import type {
  CartConflictReason,
  PurchaseMode,
} from "@lib/util/subscription-types"
import { describeCartConflict } from "@lib/util/subscriptions"

type CartConflictProps = {
  adding: PurchaseMode
  reason: CartConflictReason
  busy: boolean
  onReplace: () => void
  onKeep: () => void
}

/** Shown instead of silently breaking a cart: a subscription checks out alone. */
export default function CartConflict({
  adding,
  reason,
  busy,
  onReplace,
  onKeep,
}: CartConflictProps) {
  const copy = describeCartConflict(adding, reason)

  return (
    <div
      className="border border-mist-strong bg-paper-light flex flex-col gap-3 p-4"
      role="alert"
      data-testid="cart-conflict"
    >
      <p className="text-sm text-ink-soft leading-relaxed">{copy.message}</p>
      <div className="flex flex-col gap-2 xsmall:flex-row">
        <button
          type="button"
          className="btn-ink"
          onClick={onReplace}
          disabled={busy}
          data-testid="cart-conflict-replace"
        >
          {copy.replaceLabel}
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={onKeep}
          disabled={busy}
          data-testid="cart-conflict-keep"
        >
          {copy.keepLabel}
        </button>
      </div>
    </div>
  )
}
