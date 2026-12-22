import { loadStripe } from "@stripe/stripe-js/pure"
import { canadaStripeProviderId } from "./constants"

// The pure entrypoint leaves Stripe unloaded until a shopper opts into
// address search or checkout needs the selected payment account.
function stripeAccount(key?: string) {
  let promise: ReturnType<typeof loadStripe> | undefined
  return {
    key,
    get promise() {
      if (!key) return null
      // The test-mode assistant overlays the submit button on narrow phones.
      promise ??= loadStripe(key, {
        developerTools: { assistant: { enabled: false } },
      })
      return promise
    },
  }
}

const defaultStripe = stripeAccount(process.env.NEXT_PUBLIC_STRIPE_KEY)
const canadaStripe = stripeAccount(process.env.NEXT_PUBLIC_STRIPE_CA_KEY)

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
