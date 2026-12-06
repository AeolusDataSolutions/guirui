import {
  MANUAL_PROVIDER,
  isStripeCardProvider,
} from "../../scripts/payment-providers"

export type PaymentLike = { provider_id?: string | null; data?: unknown }

export type SavedCard = {
  provider_id: string
  payment_method_id: string | null
  card_brand: string | null
  card_last4: string | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const text = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null

const stripeCard = (providerId: string, data: unknown): SavedCard | null => {
  if (!isRecord(data) || data.setup_future_usage !== "off_session") {
    return null
  }
  // A PaymentIntent holds the method as an id, or as an object when expanded.
  const method = data.payment_method
  const id = isRecord(method) ? text(method.id) : text(method)
  if (!id || (isRecord(method) && method.type !== "card")) {
    return null
  }
  const card = isRecord(method) && isRecord(method.card) ? method.card : {}
  return {
    provider_id: providerId,
    payment_method_id: id,
    card_brand: text(card.brand),
    card_last4: text(card.last4),
  }
}

/**
 * The card a standing order can be charged with, read from the order's
 * payments: the Stripe card provider, a PaymentIntent saved for off-session
 * use, and a card (a bank account or other method is refused). The manual
 * provider has nothing to save and counts only when `allowManual` is set, which
 * the caller does in tests.
 */
export function savedCardFrom(
  payments: readonly PaymentLike[],
  { allowManual }: { allowManual: boolean },
): SavedCard | null {
  for (const payment of payments) {
    if (isStripeCardProvider(payment?.provider_id)) {
      const card = stripeCard(payment.provider_id, payment.data)
      if (card) {
        return card
      }
    } else if (allowManual && payment?.provider_id === MANUAL_PROVIDER) {
      return {
        provider_id: MANUAL_PROVIDER,
        payment_method_id: null,
        card_brand: null,
        card_last4: null,
      }
    }
  }
  return null
}
