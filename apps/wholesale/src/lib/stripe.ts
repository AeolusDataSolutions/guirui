import { loadStripe } from "@stripe/stripe-js"
import { canadaStripeProviderId } from "./constants"

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY
const canadaStripeKey = process.env.NEXT_PUBLIC_STRIPE_CA_KEY
const defaultStripe = { key: stripeKey, promise: stripeKey ? loadStripe(stripeKey) : null }
const canadaStripe = { key: canadaStripeKey, promise: canadaStripeKey ? loadStripe(canadaStripeKey) : null }

export function stripeForProvider(providerId?: string) {
  return providerId === canadaStripeProviderId ? canadaStripe : defaultStripe
}

export function stripeForRegion(
  currencyCode?: string | null,
  countryCode?: string | null
) {
  const prefersCanada =
    currencyCode?.trim().toLowerCase() === "cad" ||
    countryCode?.trim().toLowerCase() === "ca"

  if (prefersCanada && canadaStripe.promise) {
    return canadaStripe.promise
  }

  return defaultStripe.promise ?? canadaStripe.promise
}
