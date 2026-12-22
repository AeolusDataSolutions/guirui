import { canadaStripeProviderId } from "@lib/constants"
import {
  loadStripe,
  type Stripe,
  type StripeElementsOptions,
} from "@stripe/stripe-js"

const stripeKey =
  process.env.NEXT_PUBLIC_STRIPE_KEY ||
  process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY

const medusaAccountId = process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_ACCOUNT_ID

// The test-mode assistant otherwise floats over the address dialog's Save button.
const developerTools = { assistant: { enabled: false } }

// Cache one promise per account and only load the one the page needs.
// A blocked Stripe script must not reject an unused account's promise.
function stripeAccount(key?: string, stripeAccount?: string) {
  let promise: ReturnType<typeof loadStripe> | undefined
  return {
    key,
    get promise() {
      if (!key) return null
      promise ??= loadStripe(key, {
        developerTools,
        ...(stripeAccount ? { stripeAccount } : {}),
      }).catch(() => null)
      return promise
    },
  }
}

const defaultStripe = stripeAccount(stripeKey, medusaAccountId)
const canadaStripe = stripeAccount(process.env.NEXT_PUBLIC_STRIPE_CA_KEY)

export const STRIPE_APPEARANCE: StripeElementsOptions["appearance"] = {
  theme: "flat",
  variables: {
    colorPrimary: "#3f5a17",
    colorBackground: "#fbf9f4",
    colorText: "#26211d",
    colorTextSecondary: "#4f4840",
    colorDanger: "#8a4b2a",
    fontFamily:
      '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, sans-serif',
    borderRadius: "0px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "1px solid #c7bfb0", minHeight: "45px" },
    ".Input:focus": { border: "1px solid #26211d", boxShadow: "none" },
    ".AccordionItem": { border: "1px solid #ddd6c7" },
  },
}

export function stripeForProvider(providerId?: string): {
  key: string | undefined
  promise: Promise<Stripe | null> | null
} {
  return providerId === canadaStripeProviderId ? canadaStripe : defaultStripe
}

export function stripeForRegion(
  currencyCode?: string | null,
  countryCode?: string | null
): Promise<Stripe | null> | null {
  const prefersCanada =
    currencyCode?.trim().toLowerCase() === "cad" ||
    countryCode?.trim().toLowerCase() === "ca"

  if (prefersCanada && canadaStripe.promise) {
    return canadaStripe.promise
  }

  return defaultStripe.promise ?? canadaStripe.promise
}
