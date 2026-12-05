import { canadaStripeProviderId } from "@lib/constants"
import { loadStripe, type Stripe, type StripeElementsOptions } from "@stripe/stripe-js"

const stripeKey =
  process.env.NEXT_PUBLIC_STRIPE_KEY ||
  process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY

const medusaAccountId = process.env.NEXT_PUBLIC_MEDUSA_PAYMENTS_ACCOUNT_ID

const defaultPromise = stripeKey
  ? loadStripe(
      stripeKey,
      medusaAccountId ? { stripeAccount: medusaAccountId } : undefined
    )
  : null

const canadaStripeKey = process.env.NEXT_PUBLIC_STRIPE_CA_KEY
const canadaPromise = canadaStripeKey ? loadStripe(canadaStripeKey) : null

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
  return providerId === canadaStripeProviderId
    ? { key: canadaStripeKey, promise: canadaPromise }
    : { key: stripeKey, promise: defaultPromise }
}

export function stripeForRegion(
  currencyCode?: string | null,
  countryCode?: string | null
): Promise<Stripe | null> | null {
  const prefersCanada =
    currencyCode?.trim().toLowerCase() === "cad" ||
    countryCode?.trim().toLowerCase() === "ca"

  if (prefersCanada && canadaPromise) {
    return canadaPromise
  }

  return defaultPromise ?? canadaPromise
}
