/**
 * Payment providers offered in the US and Canada regions.
 *
 * The Stripe plugin registers one provider per payment method family
 * (Bancontact, BLIK, iDEAL, OXXO, ...). Only the main Stripe provider is
 * offered: its Payment Element shows cards plus whatever wallets are enabled
 * in the Stripe Dashboard (Apple Pay, Google Pay, Link). Manual payment is
 * the fallback where Stripe is not configured (local development and CI).
 */
export const STRIPE_CARD_PROVIDER = "pp_stripe_stripe"
export const CANADA_STRIPE_CARD_PROVIDER = "pp_stripe_stripe-ca"

export function isStripeCardProvider(id?: string | null): id is typeof STRIPE_CARD_PROVIDER | typeof CANADA_STRIPE_CARD_PROVIDER {
  return id === STRIPE_CARD_PROVIDER || id === CANADA_STRIPE_CARD_PROVIDER
}
export const MANUAL_PROVIDER = "pp_system_default"

export function storePaymentProviders(available: string[]): string[] {
  return available.includes(STRIPE_CARD_PROVIDER)
    ? [STRIPE_CARD_PROVIDER]
    : [MANUAL_PROVIDER]
}
