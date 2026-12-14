/**
 * Stored by the pause job as `metadata.pause_context.reason`, so the customer
 * email, the storefront notice and the resume date can tell a pause caused by a
 * failed renewal payment from one the customer asked for.
 */
export const PAYMENT_PAUSE_REASON = "payment_failed"

export function isPaymentPause(metadata: Record<string, unknown> | null | undefined): boolean {
  const context = metadata?.pause_context
  return typeof context === "object" && context !== null && (context as { reason?: unknown }).reason === PAYMENT_PAUSE_REASON
}
