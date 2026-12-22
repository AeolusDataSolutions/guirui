import { isEmpty } from "./isEmpty"
import { currencyLabel } from "./currency-label"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
  /**
   * Prefix USD and CAD amounts with US$ or CA$ instead of a bare "$". Used on
   * cart and checkout, where the currency must be unambiguous.
   */
  labelCurrency?: boolean
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits,
  maximumFractionDigits,
  locale = "en-US",
  labelCurrency = false,
}: ConvertToLocaleParams) => {
  const label = labelCurrency ? currencyLabel(currency_code) : null
  if (label) {
    const digits = new Intl.NumberFormat(locale, {
      minimumFractionDigits: minimumFractionDigits ?? 2,
      maximumFractionDigits: maximumFractionDigits ?? 2,
    }).format(amount)
    return `${label}${digits}`
  }

  return currency_code && !isEmpty(currency_code)
    ? new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency_code,
        minimumFractionDigits,
        maximumFractionDigits,
      }).format(amount)
    : amount.toString()
}
