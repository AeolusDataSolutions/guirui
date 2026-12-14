export type PaymentContext = {
  payment_provider_id?: string | null
  payment_method_reference?: string | null
} | null

export type SubscriptionForPaymentMatch = {
  id: string
  customer_id?: string | null
  status?: string | null
  cancelled_at?: string | Date | null
  cancel_effective_at?: string | Date | null
  payment_context?: PaymentContext
}

export type OldPaymentMethod = { providerId: string; reference: string }

const read = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null

/** The reusable card a subscription renews with, if it has one. */
export function oldPaymentMethodOf(subscription: SubscriptionForPaymentMatch): OldPaymentMethod | undefined {
  const providerId = read(subscription.payment_context?.payment_provider_id)
  const reference = read(subscription.payment_context?.payment_method_reference)
  return providerId && reference ? { providerId, reference } : undefined
}

const isCanceled = (subscription: SubscriptionForPaymentMatch): boolean =>
  subscription.status === "cancelled" || !!subscription.cancelled_at || !!subscription.cancel_effective_at

/**
 * The other subscriptions of the same customer that renew with the same card
 * and provider. Paused and past-due subscriptions still renew, so they move too.
 */
export function selectPaymentMethodSiblings(
  subscriptions: SubscriptionForPaymentMatch[],
  input: { customerId: string; excludeId: string; old: OldPaymentMethod | undefined; newReference?: string }
): SubscriptionForPaymentMatch[] {
  const { old } = input
  // Nothing to move when there was no saved card, or the card did not change.
  if (!old || old.reference === input.newReference) return []
  return subscriptions.filter((subscription) => {
    if (subscription.id === input.excludeId) return false
    if (subscription.customer_id !== input.customerId) return false
    if (isCanceled(subscription)) return false
    const method = oldPaymentMethodOf(subscription)
    return method?.providerId === old.providerId && method.reference === old.reference
  })
}
