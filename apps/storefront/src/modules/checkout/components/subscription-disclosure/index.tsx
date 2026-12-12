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
  const availableOffers = offers.length > 0 ? offers : singleOffer ? [singleOffer] : []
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
    convertToLocale({ amount, currency_code: currencyCode })

  const starterToRefill =
    !mixed && offer && resolved && isStarterToRefillOffer(offer)
      ? (() => {
          const recurringAmount = subscriptionPrice(
            offer.recurring_unit_amount!,
            resolved.frequency.discount
          )
          const recurringMerchandiseLabel = convertToLocale({
            amount: recurringAmount,
            currency_code: offer.recurring_currency_code ?? cart.currency_code,
          })
          const recurringShippingLabel = renewalShippingQuote
            ? renewalShippingQuote.amount === 0
              ? "free"
              : convertToLocale({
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
          productTitle:
            resolved.item.product_title ?? resolved.item.title,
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
      className="flex flex-col gap-y-3 p-5 mb-6 bg-paper-deep"
      data-testid="subscription-disclosure"
    >
      <p className="label-eyebrow">Auto-renewal</p>
      {mixed && consentLines ? (
        <div
          className="flex flex-col gap-2 font-sans text-sm leading-relaxed text-ink"
          data-testid="subscription-disclosure-text"
        >
          <p>You are subscribing to:</p>
          <ul className="flex flex-col gap-1" data-testid="subscription-consent-lines">
            {consentLines.map((line) => (
              <li key={line.key} data-testid="subscription-consent-line">
                {line.productTitle}
                {line.variantTitle ? ` (${line.variantTitle})` : ""}: renews{" "}
                {line.cadenceLabel.toLowerCase()} at{" "}
                {formatMoney(line.renewalPrice, line.currencyCode)}.
                {line.starterToRefill ? " Renewals ship a 30g refill." : ""}
              </li>
            ))}
          </ul>
          <p>
            Renewal pricing follows current catalog pricing. Shipping and tax
            at renewal may differ. Manage or cancel in your account.
          </p>
        </div>
      ) : (
        <p
          className="font-sans text-sm leading-relaxed text-ink"
          data-testid="subscription-disclosure-text"
        >
          {text}
        </p>
      )}
      <EditorialCheckbox
        align="start"
        checked={acknowledged}
        onChange={(event) => onAcknowledge(event.target.checked)}
        label="I understand this subscription renews automatically and my card will be charged as described above until I cancel."
        data-testid="subscription-acknowledge"
      />
    </div>
  )
}
