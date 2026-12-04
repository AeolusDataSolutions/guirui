export const AMBASSADOR_COUNTRIES = ["US", "CA"] as const
export type AmbassadorCountry = (typeof AMBASSADOR_COUNTRIES)[number]

export const AMBASSADOR_STATUSES = ["active", "ended"] as const
export type AmbassadorStatus = (typeof AMBASSADOR_STATUSES)[number]

export const AMBASSADOR_APPLICATION_STATUSES = ["new", "invited", "declined"] as const
export type AmbassadorApplicationStatus = (typeof AMBASSADOR_APPLICATION_STATUSES)[number]

/** Commission rate on net order value (docs/marketing/ambassador-terms.md). */
export const COMMISSION_RATE = 0.15

/** Days after delivery during which an order can still be returned. */
export const RETURN_WINDOW_DAYS = 30

/**
 * Days added to shipped_at when a fulfillment was never marked delivered. The
 * team marks deliveries by hand and no carrier feed sets delivered_at, so this
 * stands in for transit time (USPS ground to the US or Canada, plus customs
 * for Canada). It is deliberately on the long side: paying a little later is
 * safer than paying before a customer could still return the order.
 */
export const TRANSIT_ALLOWANCE_DAYS = 10

/** Smallest balance that is paid out, in major units, by currency. */
export const PAYOUT_THRESHOLDS: Record<string, number> = {
  usd: 25,
  cad: 35,
}

export const PAYOUT_CURRENCIES = ["usd", "cad"] as const

export const PAYOUT_METHODS: Record<AmbassadorCountry, "paypal" | "interac_etransfer"> = {
  US: "paypal",
  CA: "interac_etransfer",
}

/** Currency an ambassador is normally paid in, by country. */
export const DEFAULT_CURRENCY: Record<AmbassadorCountry, string> = {
  US: "usd",
  CA: "cad",
}

/** Upper case, 3 to 32 characters, starting with a letter or a digit. */
export const AMBASSADOR_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/
