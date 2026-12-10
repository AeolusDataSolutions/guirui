"use client"

import { convertToLocale } from "@lib/util/money"
import type {
  SubscriptionOffer,
  SubscriptionRenewalShippingQuote,
} from "@lib/util/subscription-types"
import {
  buildAutoRenewalDisclosure,
  deriveFirstRenewalDate,
  formatDiscount,
  isStarterToRefillOffer,
  resolveSubscriptionLine,
  subscriptionPrice,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import { EditorialCheckbox } from "@modules/checkout/components/editorial-controls"
import { useState } from "react"

type SubscriptionDisclosureProps = {
  cart: HttpTypes.StoreCart
  offer: SubscriptionOffer
  renewalShippingQuote?: SubscriptionRenewalShippingQuote | null
  acknowledged: boolean
  onAcknowledge: (value: boolean) => void
}

/**
 * Auto-renewal disclosure beside the Place order button, with a checkbox the
 * customer must tick. Every figure comes from the cart (the price actually
 * charged today) and the offer (cadence, discount, trial, minimum).
 */
export default function SubscriptionDisclosure({
  cart,
  offer,
  renewalShippingQuote = null,
  acknowledged,
  onAcknowledge,
}: SubscriptionDisclosureProps) {
  // Fixed at mount so the first renewal date does not change under the reader.
  const [now] = useState(() => new Date())
  const resolved = resolveSubscriptionLine(cart, offer)

  if (!resolved) {
    return null
  }

  const formatMoney = (amount: number) =>
    convertToLocale({ amount, currency_code: cart.currency_code })

  const starterToRefill = isStarterToRefillOffer(offer)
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

  const text = buildAutoRenewalDisclosure({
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

  return (
    <div
      className="flex flex-col gap-y-3 p-5 mb-6 bg-paper-deep"
      data-testid="subscription-disclosure"
    >
      <p className="label-eyebrow">Auto-renewal</p>
      <p
        className="font-sans text-sm leading-relaxed text-ink"
        data-testid="subscription-disclosure-text"
      >
        {text}
      </p>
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
