import { currencySwitchNotice } from "@lib/util/currency-label"

/**
 * Says so when the cart was moved to this page's currency. Renders only on
 * the request that made the switch, so shoppers see why prices changed.
 */
export default function CurrencySwitchNotice({
  fromCurrency,
  toCurrency,
}: {
  fromCurrency: string | null
  toCurrency: string | null | undefined
}) {
  const message = currencySwitchNotice(fromCurrency, toCurrency)
  if (!message) return null

  return (
    <div
      role="status"
      data-testid="currency-switch-notice"
      className="flex items-center justify-center border-b border-mist bg-paper-deep px-4 py-2 text-center text-storefront-small text-ink"
    >
      {message}
    </div>
  )
}
