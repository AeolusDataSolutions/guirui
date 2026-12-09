import { convertToLocale } from "@lib/util/money"
import type {
  SubscriptionFrequency,
  SubscriptionOffer,
} from "@lib/util/subscription-types"
import {
  cadenceKey,
  formatCadence,
  formatDiscount,
  isStarterToRefillOffer,
  subscriptionPrice,
} from "@lib/util/subscriptions"
import { clx } from "@modules/common/components/ui"

export const ONE_TIME_KEY = "one_time"

type PurchaseModeProps = {
  offer: SubscriptionOffer
  /** Price of the selected variant before any subscription discount. */
  grossAmount: number | null
  currencyCode: string | null
  /** ONE_TIME_KEY or the cadenceKey of a frequency. */
  selected: string
  onSelect: (key: string) => void
  disabled: boolean
}

const optionClass = (selected: boolean) =>
  clx(
    "flex items-start justify-between gap-4 px-3.5 py-3 text-left transition-colors disabled:opacity-50",
    selected
      ? "bg-ink text-paper-light"
      : "bg-paper-light text-ink hover:bg-paper-deep"
  )

/**
 * The discounted unit price of a frequency, for display only. The cart
 * adjustment the backend applies is authoritative.
 */
export function frequencyPrice(
  gross: number | null,
  frequency: SubscriptionFrequency
): number | null {
  return gross === null ? null : subscriptionPrice(gross, frequency.discount)
}

/** Choice between a one-time purchase and each subscription cadence. */
export default function PurchaseMode({
  offer,
  grossAmount,
  currencyCode,
  selected,
  onSelect,
  disabled,
}: PurchaseModeProps) {
  const money = (amount: number | null) =>
    amount === null || !currencyCode
      ? null
      : convertToLocale({ amount, currency_code: currencyCode })
  const starterToRefill = isStarterToRefillOffer(offer)
  const recurringCurrency = offer.recurring_currency_code ?? currencyCode
  const recurringMoney = (amount: number | null) =>
    amount === null || !recurringCurrency
      ? null
      : convertToLocale({ amount, currency_code: recurringCurrency })
  const formatMoney = (amount: number) => money(amount) ?? String(amount)

  const chosen = offer.allowed_frequencies.find(
    (frequency) => cadenceKey(frequency) === selected
  )
  const chosenFirst = chosen ? frequencyPrice(grossAmount, chosen) : null
  const chosenRecurring =
    chosen && starterToRefill
      ? frequencyPrice(offer.recurring_unit_amount ?? null, chosen)
      : null

  return (
    <fieldset className="flex flex-col gap-y-2" data-testid="purchase-mode">
      <legend className="label-eyebrow mb-1.5">Purchase</legend>
      <div
        role="radiogroup"
        aria-label="Purchase"
        className="grid grid-cols-1 divide-y divide-mist border border-mist-strong"
      >
        <button
          type="button"
          role="radio"
          aria-checked={selected === ONE_TIME_KEY}
          onClick={() => onSelect(ONE_TIME_KEY)}
          disabled={disabled}
          className={optionClass(selected === ONE_TIME_KEY)}
          data-testid="purchase-one-time"
        >
          <span className="text-storefront-small">
            One-time purchase
          </span>
          <span className="text-storefront-small tabular-nums">
            {money(grossAmount)}
          </span>
        </button>

        {offer.allowed_frequencies.map((frequency) => {
          const key = cadenceKey(frequency)
          const isSelected = key === selected
          const price = frequencyPrice(grossAmount, frequency)
          const recurringPrice = starterToRefill
            ? frequencyPrice(offer.recurring_unit_amount ?? null, frequency)
            : null
          const discount = frequency.discount
            ? formatDiscount(frequency.discount, formatMoney)
            : null

          return (
            <button
              type="button"
              role="radio"
              aria-checked={isSelected}
              key={key}
              onClick={() => onSelect(key)}
              disabled={disabled}
              className={optionClass(isSelected)}
              data-testid="purchase-subscribe"
            >
              <span className="flex flex-col gap-0.5">
                <span className="text-storefront-small">
                  {discount ? `Subscribe & save ${discount}` : "Subscribe"}
                </span>
                {starterToRefill && recurringPrice !== null ? (
                  <>
                    <span
                      className={clx(
                        "text-xs",
                        isSelected ? "text-paper-light/75" : "text-ink-muted"
                      )}
                    >
                      {`First shipment: ${money(price)} · Tin + 30g refill`}
                    </span>
                    <span
                      className={clx(
                        "text-xs",
                        isSelected ? "text-paper-light/75" : "text-ink-muted"
                      )}
                    >
                      {`Then ${recurringMoney(recurringPrice)} ${formatCadence(frequency).toLowerCase()} · 30g refill`}
                    </span>
                  </>
                ) : (
                  <span
                    className={clx(
                      "text-xs",
                      isSelected ? "text-paper-light/75" : "text-ink-muted"
                    )}
                  >
                    {formatCadence(frequency)}
                  </span>
                )}
              </span>
              <span className="flex items-baseline gap-2 text-storefront-small tabular-nums">
                {price !== null && price !== grossAmount && (
                  <span
                    className={clx(
                      "line-through",
                      isSelected ? "text-paper-light/60" : "text-ink-muted"
                    )}
                  >
                    {money(grossAmount)}
                  </span>
                )}
                <span>{money(price)}</span>
              </span>
            </button>
          )
        })}
      </div>

      {chosen && (
        <p
          className="text-xs text-ink-muted"
          data-testid="purchase-subscribe-note"
        >
          {starterToRefill && chosenRecurring !== null
            ? `First shipment: ${money(chosenFirst)} · Tin + 30g refill. Then ${recurringMoney(chosenRecurring)} ${formatCadence(chosen).toLowerCase()} · 30g refill, plus shipping and tax. Skip, pause or cancel any time from your account.`
            : `Delivered ${formatCadence(chosen).toLowerCase()}. Skip, pause or cancel any time from your account.`}
        </p>
      )}
    </fieldset>
  )
}
