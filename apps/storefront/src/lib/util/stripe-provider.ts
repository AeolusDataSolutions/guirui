import { canadaStripeProviderId, isStripeLike } from "@lib/constants"

/**
 * The Stripe-like provider whose Stripe account the shared Elements must use:
 * the selected one, else the region's only (or best) available one. Place
 * Order starts its session on the selected provider, so the Elements account
 * always follows it.
 */
export const resolveStripeProviderId = ({
  selected,
  available,
  currencyCode,
  countryCode,
}: {
  selected?: string
  available: readonly { id: string }[]
  currencyCode?: string | null
  countryCode?: string | null
}): string | undefined => {
  if (isStripeLike(selected)) {
    return selected
  }

  const stripeLike = available.map(({ id }) => id).filter((id) => isStripeLike(id))
  if (stripeLike.length <= 1) {
    return stripeLike[0]
  }

  const prefersCanada =
    currencyCode?.trim().toLowerCase() === "cad" ||
    countryCode?.trim().toLowerCase() === "ca"
  if (prefersCanada && stripeLike.includes(canadaStripeProviderId)) {
    return canadaStripeProviderId
  }
  return (
    stripeLike.find((id) => id !== canadaStripeProviderId) ?? stripeLike[0]
  )
}
