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
  const recurringGross = starterToRefill
    ? (offer.recurring_unit_amount ?? null)
    : null
  const activeRecurringPrice = starterToRefill
    ? frequencyPrice(recurringGross, activeFrequency)
    : null
  const activeDiscount = activeFrequency.discount
    ? formatDiscount(activeFrequency.discount, formatMoney)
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
          className={clx(
            "flex flex-col transition-colors",
            isSubscribing
              ? "bg-ink text-paper-light"
              : "bg-paper-light text-ink"
          )}
        >
          <button
            type="button"
            role="radio"
            aria-checked={isSubscribing}
            disabled={disabled}
            onClick={() => onSelect(cadenceKey(activeFrequency))}
            className={clx(
              "flex w-full items-baseline justify-between gap-4 px-3.5 py-3 text-left transition-colors disabled:opacity-50",
              !isSubscribing && "hover:bg-paper-deep"
            )}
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
                    "line-through",
                    isSubscribing ? "text-paper-light/60" : "text-ink-muted"
                  )}
                >
                  {money(grossAmount)}
                </span>
              )}
              <span>{money(activePrice)}</span>
            </span>
          </button>

          <div className="flex flex-col gap-y-2.5 px-3.5 pb-3.5 pt-0.5">
            {offer.allowed_frequencies.length > 1 ? (
              <div className="flex flex-col gap-1.5">
                <span
                  className={clx(
                    "text-xs",
                    isSubscribing ? "text-paper-light/70" : "text-ink-muted"
                  )}
                >
                  Delivery frequency
                </span>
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
                        onClick={() => {
                          setActiveKey(key)
                          onSelect(key)
                        }}
                        data-testid={`purchase-cadence-${key}`}
                        className={clx(
                          "border px-3 py-1.5 text-xs transition-colors disabled:opacity-50",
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
              </div>
            ) : (
              !starterToRefill && (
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

            {starterToRefill && activeRecurringPrice !== null && (
              <div
                className={clx(
                  "flex flex-col gap-1.5 border-t pt-2.5",
                  isSubscribing ? "border-paper-light/20" : "border-mist"
                )}
                data-testid="purchase-starter-breakdown"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span
                    className={clx(
                      "text-storefront-small font-medium",
                      isSubscribing ? "text-paper-light" : "text-ink"
                    )}
                  >
                    {`Then ${formatCadence(activeFrequency).toLowerCase()} · 30g refill`}
                  </span>
                  <span className="flex items-baseline gap-1.5 tabular-nums">
                    {recurringGross !== null &&
                      activeRecurringPrice !== recurringGross && (
                        <span
                          className={clx(
                            "text-xs line-through",
                            isSubscribing
                              ? "text-paper-light/60"
                              : "text-ink-muted"
                          )}
                        >
                          {recurringMoney(recurringGross)}
                        </span>
                      )}
                    <span
                      className={clx(
                        "text-base font-medium",
                        isSubscribing ? "text-paper-light" : "text-ink"
                      )}
                    >
                      {recurringMoney(activeRecurringPrice)}
                    </span>
                  </span>
                </div>
                <div
                  className={clx(
                    "flex items-baseline justify-between gap-4 text-xs",
                    isSubscribing ? "text-paper-light/70" : "text-ink-muted"
                  )}
                >
                  <span>First shipment · Tin + 30g refill</span>
                  <span className="tabular-nums">{money(activePrice)}</span>
                </div>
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
          {starterToRefill && activeRecurringPrice !== null
            ? "Plus shipping and tax. Skip, pause or cancel any time from your account."
            : `Delivered ${formatCadence(chosen).toLowerCase()}. Skip, pause or cancel any time from your account.`}
        </p>
      )}
    </fieldset>
  )
}
