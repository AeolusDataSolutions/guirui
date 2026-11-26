/** Identifier the tax module combines with the provider id to register it. */
export const US_SALES_TAX_IDENTIFIER = "us-sales-tax"

/**
 * Provider id stored on the US country tax region. The tax module registers a
 * provider as `tp_<identifier>_<id>`, and medusa-config.ts uses id "main".
 */
export const US_SALES_TAX_PROVIDER_ID = "tp_us-sales-tax_main"

/** Provider id of the built-in provider (flat rates from tax regions). */
export const SYSTEM_TAX_PROVIDER_ID = "tp_system"

/** Key under which the setTaxLineContext hook passes item data to the provider. */
export const US_SALES_TAX_CONTEXT_KEY = "us_sales_tax"

/**
 * Metadata keys with this prefix belong to this module. The store API strips
 * them from cart metadata, because a customer could otherwise forge them and
 * the cart's metadata is copied onto the order.
 */
export const US_SALES_TAX_METADATA_PREFIX = "us_sales_tax_"

/** Order metadata key holding the Stripe tax transaction id once committed. */
export const ORDER_TRANSACTION_METADATA_KEY = "us_sales_tax_transaction_id"

/**
 * Order metadata key holding a map of Medusa refund id to the Stripe tax
 * reversal id created for it.
 */
export const ORDER_REVERSALS_METADATA_KEY = "us_sales_tax_reversals"

/** Stripe product tax codes. See https://docs.stripe.com/tax/tax-codes. */
export const TAX_CODES = {
  /** Tea Leaves or Tea Bags */
  TEA: "txcd_41050008",
  /** Food/TPP Bundle with Food less than 50% */
  BUNDLE: "txcd_40050006",
  /** General - Tangible Goods */
  GENERAL: "txcd_99999999",
  /** Shipping */
  SHIPPING: "txcd_92010001",
  /** Used when a product has no explicit mapping. */
  DEFAULT: "txcd_99999999",
} as const

/** Stripe Tax is opt-in: nothing in this module runs unless this is "true". */
export function isUsSalesTaxEnabled(env: Record<string, string | undefined>): boolean {
  return env.STRIPE_TAX_ENABLED === "true"
}
