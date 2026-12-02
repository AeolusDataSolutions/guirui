const FINISHED = ["succeeded", "held", "failed", "skipped", "needs_attention"] as const

/** Statuses of runs that may still need something done. */
export const OPEN_STATUSES = ["scheduled", "reminded", "processing"] as const

/** A finished run is never processed again unless an admin reopens it. */
export const isFinished = (status: string): boolean =>
  (FINISHED as readonly string[]).includes(status)

/** What decides whether a buyer may still change a run. */
export type RunState = {
  status: string
  cart_id?: string | null
  payment_intent_id?: string | null
}

/**
 * A run nothing has started on: no cart and no payment. A buyer's change can
 * still move, re-tell or end it.
 */
export const isOpenRun = (run: RunState): boolean =>
  (run.status === "scheduled" || run.status === "reminded") && !run.cart_id && !run.payment_intent_id

/** A run being charged or placed: it has a cart or a payment and has not ended. */
export const isInProgress = (run: RunState): boolean =>
  !isFinished(run.status) && Boolean(run.cart_id || run.payment_intent_id)
