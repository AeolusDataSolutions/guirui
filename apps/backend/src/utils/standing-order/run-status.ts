const FINISHED = ["succeeded", "held", "failed", "skipped", "needs_attention"] as const

/** Statuses of runs that may still need something done. */
export const OPEN_STATUSES = ["scheduled", "reminded", "processing"] as const

/** A finished run is never processed again unless an admin reopens it. */
export const isFinished = (status: string): boolean =>
  (FINISHED as readonly string[]).includes(status)
