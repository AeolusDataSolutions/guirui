import { STRIPE_CARD_PROVIDER } from "../../scripts/payment-providers"
import type { SavedCard } from "./saved-card"
import { retrievePaymentMethod, type PaymentMethod, type StripeDeps } from "./stripe-intents"

/**
 * Checks a saved payment method that Medusa only knows by its id. Returns the
 * plan with the card's brand and last four, null when it is not a card, or the
 * plan unchanged, with a warning, when Stripe cannot answer: the order is
 * already placed, and a run checks the card again before charging it.
 */
export async function verifyCard<T extends SavedCard>(
  plan: T,
  stripe: StripeDeps,
  warn: (message: string) => void,
): Promise<T | null> {
  const { provider_id, payment_method_id, card_last4 } = plan
  if (provider_id !== STRIPE_CARD_PROVIDER || !payment_method_id || card_last4) {
    return plan
  }
  if (!stripe.apiKey) {
    warn("Stripe is not configured, so the saved card was not checked.")
    return plan
  }
  let method: PaymentMethod | null
  try {
    method = await retrievePaymentMethod(payment_method_id, stripe)
  } catch (error) {
    warn(`The saved card was not checked: ${(error as Error).message}`)
    return plan
  }
  return method?.type === "card"
    ? { ...plan, card_brand: method.brand, card_last4: method.last4 }
    : null
}
