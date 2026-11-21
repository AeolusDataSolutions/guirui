"use client"

import { convertToLocale } from "@lib/util/money"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import {
  buildAutoRenewalDisclosure,
  deriveFirstRenewalDate,
  formatDiscount,
  resolveSubscriptionLine,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import { useState } from "react"

type SubscriptionDisclosureProps = {
  cart: HttpTypes.StoreCart
  offer: SubscriptionOffer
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
  })

  return (
    <div
      className="label-box flex flex-col gap-y-3 p-4 mb-6"
      data-testid="subscription-disclosure"
    >
      <p className="label-eyebrow">Auto-renewal</p>
      <p
        className="text-base-regular"
        data-testid="subscription-disclosure-text"
      >
        {text}
      </p>
      <label className="flex items-start gap-x-3 text-base-regular cursor-pointer">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 shrink-0 accent-ink"
          checked={acknowledged}
          onChange={(event) => onAcknowledge(event.target.checked)}
          data-testid="subscription-acknowledge"
        />
        <span>
          I understand this subscription renews automatically and my card will
          be charged as described above until I cancel.
        </span>
      </label>
    </div>
  )
}
