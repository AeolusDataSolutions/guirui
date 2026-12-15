"use client"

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
import { useEffect, useState } from "react"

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

const RadioDot = ({ checked }: { checked: boolean }) => (
  <span
    aria-hidden="true"
    className={clx(
      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
      checked ? "border-ink" : "border-mist-strong"
    )}
  >
    {checked && <span className="h-2 w-2 rounded-full bg-ink" />}
  </span>
)

const cardClass = (selected: boolean, disabled: boolean) =>
  clx(
    "border transition-colors",
    selected
      ? "border-ink bg-paper-deep/50"
      : "border-mist bg-paper-light",
    !selected && !disabled && "hover:border-ink/40 hover:bg-paper-deep/25"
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

/** Choice between a one-time purchase and Subscribe & save with cadence pills. */
export default function PurchaseMode({
  offer,
  grossAmount,
  currencyCode,
  selected,
  onSelect,
  disabled,
}: PurchaseModeProps) {
  const defaultFrequencyKey = cadenceKey(offer.allowed_frequencies[0])
  const [activeKey, setActiveKey] = useState<string>(defaultFrequencyKey)

  useEffect(() => {
    if (selected !== ONE_TIME_KEY) {
      setActiveKey(selected)
    } else if (
      !offer.allowed_frequencies.some((f) => cadenceKey(f) === activeKey)
    ) {
      setActiveKey(defaultFrequencyKey)
    }
  }, [selected, offer.allowed_frequencies, activeKey, defaultFrequencyKey])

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

  const chosen =
    offer.allowed_frequencies.find(
      (frequency) => cadenceKey(frequency) === selected
    ) ?? null
  const isSubscribing = chosen !== null
  const activeFrequency =
    chosen ??
    offer.allowed_frequencies.find(
      (frequency) => cadenceKey(frequency) === activeKey
    ) ??
    offer.allowed_frequencies[0]
  const activePrice = frequencyPrice(grossAmount, activeFrequency)
  const activeRecurringPrice = starterToRefill
    ? frequencyPrice(offer.recurring_unit_amount ?? null, activeFrequency)
    : null
  const activeDiscount = activeFrequency.discount
    ? formatDiscount(activeFrequency.discount, formatMoney)
    : null
  const showStarterBreakdown = starterToRefill && activeRecurringPrice !== null
  const hasMultipleCadences = offer.allowed_frequencies.length > 1

  return (
    <fieldset className="flex flex-col gap-y-2" data-testid="purchase-mode">
      <legend className="sr-only">Purchase</legend>
      <div
        role="radiogroup"
        aria-label="Purchase"
        className="flex flex-col gap-y-2.5"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!isSubscribing}
          onClick={() => onSelect(ONE_TIME_KEY)}
          disabled={disabled}
          className={clx(
            cardClass(!isSubscribing, disabled),
            "flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left text-ink focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:opacity-50 cursor-pointer"
          )}
          data-testid="purchase-one-time"
        >
          <span className="flex items-center gap-3">
            <RadioDot checked={!isSubscribing} />
            <span className="text-storefront-small font-medium">
              One-time purchase
            </span>
          </span>
          <span className="text-storefront-small tabular-nums">
            {money(grossAmount)}
          </span>
        </button>

        <div
          onClick={() => {
            if (!disabled) onSelect(cadenceKey(activeFrequency))
          }}
          className={clx(
            cardClass(isSubscribing, disabled),
            "flex flex-col text-ink",
            !isSubscribing && !disabled && "cursor-pointer"
          )}
        >
          <button
            type="button"
            role="radio"
            aria-checked={isSubscribing}
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation()
              onSelect(cadenceKey(activeFrequency))
            }}
            className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:opacity-50 cursor-pointer"
            data-testid="purchase-subscribe"
          >
            <span className="flex items-center gap-3">
              <RadioDot checked={isSubscribing} />
              <span className="text-storefront-small font-medium">
                {activeDiscount
                  ? `Subscribe & save ${activeDiscount}`
                  : "Subscribe"}
              </span>
            </span>
            <span className="flex items-baseline gap-2 text-storefront-small tabular-nums">
              {activePrice !== null && activePrice !== grossAmount && (
                <span className="text-xs text-ink-muted line-through">
                  {money(grossAmount)}
                </span>
              )}
              <span>{money(activePrice)}</span>
            </span>
          </button>

          {(showStarterBreakdown || !hasMultipleCadences || isSubscribing) && (
            <div className="flex flex-col gap-y-2.5 pl-11 pr-4 pb-3.5">
              {showStarterBreakdown ? (
                <p
                  className="text-xs text-ink-muted"
                  data-testid="purchase-starter-breakdown"
                >
                  {"First order with tin · Then "}
                  <strong className="font-semibold tabular-nums text-ink">
                    {recurringMoney(activeRecurringPrice)}
                  </strong>
                  {hasMultipleCadences
                    ? " per 30g refill"
                    : ` ${formatCadence(activeFrequency).toLowerCase()} per 30g refill`}
                </p>
              ) : (
                !hasMultipleCadences && (
                  <p className="text-xs text-ink-muted">
                    {formatCadence(activeFrequency)}
                  </p>
                )
              )}

              {isSubscribing && hasMultipleCadences && (
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Delivery frequency"
                >
                  {offer.allowed_frequencies.map((frequency) => {
                    const key = cadenceKey(frequency)
                    const isActive = key === cadenceKey(activeFrequency)
                    return (
                      <button
                        type="button"
                        key={key}
                        disabled={disabled}
                        aria-pressed={isActive}
                        onClick={(event) => {
                          event.stopPropagation()
                          setActiveKey(key)
                          onSelect(key)
                        }}
                        data-testid={`purchase-cadence-${key}`}
                        className={clx(
                          "rounded-full border px-3.5 py-1.5 text-xs transition-colors disabled:opacity-50 cursor-pointer",
                          isActive
                            ? "border-ink bg-ink text-paper-light"
                            : "border-mist-strong bg-paper-light text-ink-soft hover:border-ink hover:text-ink"
                        )}
                      >
                        {formatCadence(frequency)}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </fieldset>
  )
}
