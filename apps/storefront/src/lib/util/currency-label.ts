/**
 * Cart and checkout prices must say which dollar they are in. A bare "$" is
 * ambiguous between US and Canadian dollars, so these two currencies always
 * carry a prefix on cart and checkout surfaces.
 */
export const CURRENCY_LABELS: Readonly<Record<string, string>> = {
  usd: "US$",
  cad: "CA$",
}

/** Prefix for a currency on cart/checkout, or null when none is defined. */
export function currencyLabel(currencyCode: string | null | undefined): string | null {
  if (!currencyCode) return null
  return CURRENCY_LABELS[currencyCode.toLowerCase()] ?? null
}

/**
 * Notice shown when the cart's currency changes to match the page's country.
 * Returns null when either currency has no label, so the notice never prints
 * an unlabelled amount.
 */
export function currencySwitchNotice(
  fromCurrency: string | null | undefined,
  toCurrency: string | null | undefined
): string | null {
  const from = currencyLabel(fromCurrency)
  const to = currencyLabel(toCurrency)
  if (!from || !to || from === to) return null
  return `This page is for ${countryFor(toCurrency)}, so your cart is now in ${to}. It was in ${from}. Prices below are in ${to}.`
}

function countryFor(currencyCode: string | null | undefined): string {
  return currencyCode?.toLowerCase() === "cad" ? "Canada" : "the United States"
}
