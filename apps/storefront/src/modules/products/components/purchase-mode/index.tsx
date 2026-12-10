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

const optionClass = (selected: boolean) =>
  clx(
    "flex items-start justify-between gap-4 px-3.5 py-3 text-left transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current disabled:opacity-50",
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
        className="grid grid-cols-1 divide-y divide-mist border border-mist-strong"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!isSubscribing}
          onClick={() => onSelect(ONE_TIME_KEY)}
          disabled={disabled}
          className={optionClass(!isSubscribing)}
          data-testid="purchase-one-time"
        >
          <span className="text-storefront-small">One-time purchase</span>
          <span className="text-storefront-small tabular-nums">
            {money(grossAmount)}
          </span>
        </button>

        <div
          onClick={() => {
            if (!disabled) onSelect(cadenceKey(activeFrequency))
          }}
          className={clx(
            "flex flex-col transition-colors",
            isSubscribing
              ? "bg-ink text-paper-light"
              : "bg-paper-light text-ink",
            !isSubscribing && !disabled && "cursor-pointer hover:bg-paper-deep"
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
            className="flex w-full items-baseline justify-between gap-4 px-3.5 py-3 text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current disabled:opacity-50"
            data-testid="purchase-subscribe"
          >
            <span className="text-storefront-small">
              {activeDiscount
                ? `Subscribe & save ${activeDiscount}`
                : "Subscribe"}
            </span>
            <span className="flex items-baseline gap-2 text-storefront-small tabular-nums">
              {activePrice !== null && activePrice !== grossAmount && (
                <span
                  className={clx(
                    "text-xs line-through",
                    isSubscribing ? "text-paper-light/60" : "text-ink-muted"
                  )}
                >
                  {money(grossAmount)}
                </span>
              )}
              <span>{money(activePrice)}</span>
            </span>
          </button>

          <div className="flex flex-col gap-y-2.5 px-3.5 pb-3.5">
            {showStarterBreakdown ? (
              <p
                className={clx(
                  "text-xs",
                  isSubscribing ? "text-paper-light/75" : "text-ink-muted"
                )}
                data-testid="purchase-starter-breakdown"
              >
                {"First order with tin · Then "}
                <strong
                  className={clx(
                    "font-semibold tabular-nums",
                    isSubscribing ? "text-paper-light" : "text-ink"
                  )}
                >
                  {recurringMoney(activeRecurringPrice)}
                </strong>
                {hasMultipleCadences
                  ? " per 30g refill"
                  : ` ${formatCadence(activeFrequency).toLowerCase()} per 30g refill`}
              </p>
            ) : (
              !hasMultipleCadences && (
                <p
                  className={clx(
                    "text-xs",
                    isSubscribing ? "text-paper-light/75" : "text-ink-muted"
                  )}
                >
                  {formatCadence(activeFrequency)}
                </p>
              )
            )}

            {hasMultipleCadences && (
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
                      aria-pressed={isSubscribing && isActive}
                      onClick={(event) => {
                        event.stopPropagation()
                        setActiveKey(key)
                        onSelect(key)
                      }}
                      data-testid={`purchase-cadence-${key}`}
                      className={clx(
                        "rounded-full border px-3.5 py-1.5 text-xs transition-colors disabled:opacity-50",
                        isSubscribing
                          ? isActive
                            ? "border-paper-light bg-paper-light text-ink"
                            : "border-paper-light/35 text-paper-light/85 hover:border-paper-light"
                          : isActive
                            ? "border-ink bg-paper-deep/60 text-ink"
                            : "border-mist-strong text-ink-soft hover:border-ink hover:text-ink"
                      )}
                    >
                      {formatCadence(frequency)}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {chosen && (
        <p
          className="text-xs text-ink-muted"
          data-testid="purchase-subscribe-note"
        >
          {showStarterBreakdown
            ? "Plus shipping and tax. Skip, pause or cancel any time from your account."
            : `Delivered ${formatCadence(chosen).toLowerCase()}. Skip, pause or cancel any time from your account.`}
        </p>
      )}
    </fieldset>
  )
}
