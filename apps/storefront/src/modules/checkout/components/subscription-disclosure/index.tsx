"use client"

import { convertToLocale } from "@lib/util/money"
import type {
  SubscriptionOffer,
  SubscriptionRenewalShippingQuote,
} from "@lib/util/subscription-types"
import {
  buildAutoRenewalDisclosure,
  buildSubscriptionConsentLines,
  deriveFirstRenewalDate,
  formatDiscount,
  isMixedSubscriptionCheckoutCart,
  isStarterToRefillOffer,
  resolveSubscriptionLine,
  subscriptionPrice,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import { EditorialCheckbox } from "@modules/checkout/components/editorial-controls"
import { useState } from "react"

type SubscriptionDisclosureProps = {
  cart: HttpTypes.StoreCart
  /** Every subscription line's offer. */
  offers?: SubscriptionOffer[]
  /** Single-line callers can keep passing one offer. */
  offer?: SubscriptionOffer | null
  renewalShippingQuote?: SubscriptionRenewalShippingQuote | null
  acknowledged: boolean
  onAcknowledge: (value: boolean) => void
}

/**
 * Auto-renewal disclosure beside the Place order button, with a checkbox the
 * customer must tick. A mixed cart lists every subscription line with its own
 * cadence and renewal price; a single subscription keeps the long form.
 */
export default function SubscriptionDisclosure({
  cart,
  offers = [],
  offer: singleOffer = null,
  renewalShippingQuote = null,
  acknowledged,
  onAcknowledge,
}: SubscriptionDisclosureProps) {
  // Fixed at mount so the first renewal date does not change under the reader.
  const [now] = useState(() => new Date())
  const availableOffers =
    offers.length > 0 ? offers : singleOffer ? [singleOffer] : []
  const mixed = isMixedSubscriptionCheckoutCart(cart)
  const consentLines = mixed
    ? buildSubscriptionConsentLines({
        items: cart.items,
        offers: availableOffers,
        currencyCode: cart.currency_code,
      })
    : null
  const offer = availableOffers[0] ?? null
  const resolved = mixed ? null : resolveSubscriptionLine(cart, offer)

  if (mixed ? !consentLines : !resolved) {
    return null
  }

  const formatMoney = (amount: number, currencyCode = cart.currency_code) =>
    convertToLocale({ labelCurrency: true, amount, currency_code: currencyCode })

  const starterToRefill =
    !mixed && offer && resolved && isStarterToRefillOffer(offer)
      ? (() => {
          const recurringAmount = subscriptionPrice(
            offer.recurring_unit_amount!,
            resolved.frequency.discount
          )
          const recurringMerchandiseLabel = convertToLocale({ labelCurrency: true,
            amount: recurringAmount,
            currency_code: offer.recurring_currency_code ?? cart.currency_code,
          })
          const recurringShippingLabel = renewalShippingQuote
            ? renewalShippingQuote.amount === 0
              ? "free"
              : convertToLocale({ labelCurrency: true,
                  amount: renewalShippingQuote.amount,
                  currency_code: renewalShippingQuote.currency_code,
                })
            : null
          return { recurringMerchandiseLabel, recurringShippingLabel }
        })()
      : null

  const text =
    !mixed && offer && resolved
      ? buildAutoRenewalDisclosure({
          productTitle: resolved.item.product_title ?? resolved.item.title,
          cadence: resolved.cadence,
          totalLabel: formatMoney(cart.total ?? 0),
          discountLabel: resolved.frequency.discount
            ? formatDiscount(resolved.frequency.discount, formatMoney)
            : null,
          firstRenewalDate: deriveFirstRenewalDate(
            now,
            resolved.cadence,
            offer.trial_days
          ),
          trialDays: offer.trial_days,
          minimumCycles: offer.minimum_cycles,
          starterToRefill,
        })
      : null

  return (
    <div
      className="mb-6 flex flex-col gap-y-4 border border-mist bg-paper-deep p-5"
      data-testid="subscription-disclosure"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-serif text-base text-ink">Recurring delivery</p>
        <span className="font-sans text-xs text-ink-muted">
          Pause, skip, or cancel anytime
        </span>
      </div>

      {mixed && consentLines ? (
        <div
          className="flex flex-col gap-3"
          data-testid="subscription-disclosure-text"
        >
          <ul
            className="divide-y divide-mist border border-mist bg-paper"
            data-testid="subscription-consent-lines"
          >
            {consentLines.map((line) => {
              const subtitleParts = [
                line.variantTitle,
                line.starterToRefill ? "30g refill on renewals" : null,
              ].filter(Boolean)

              return (
                <li
                  key={line.key}
                  className="flex items-baseline justify-between gap-4 px-4 py-3 font-sans text-sm"
                  data-testid="subscription-consent-line"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium text-ink">
                      {line.productTitle}
                    </span>
                    {subtitleParts.length > 0 && (
                      <span className="text-xs text-ink-soft">
                        {subtitleParts.join(" · ")}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end text-right tabular-nums">
                    <span className="font-medium text-ink">
                      {formatMoney(line.renewalPrice, line.currencyCode)}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {line.cadenceLabel.toLowerCase()}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="font-sans text-xs leading-relaxed text-ink-muted">
            Renewal prices reflect current catalog pricing, plus applicable
            shipping and tax. Manage, skip, or cancel anytime in your account.
          </p>
        </div>
      ) : (
        <p
          className="font-sans text-sm leading-relaxed text-ink-soft"
          data-testid="subscription-disclosure-text"
        >
          {text}
        </p>
      )}

      <div className="border-t border-mist pt-3.5">
        <EditorialCheckbox
          align="start"
          checked={acknowledged}
          onChange={(event) => onAcknowledge(event.target.checked)}
          label="I agree to automatic renewals and authorize recurring charges to my payment method until I cancel."
          data-testid="subscription-acknowledge"
        />
      </div>
    </div>
  )
}
