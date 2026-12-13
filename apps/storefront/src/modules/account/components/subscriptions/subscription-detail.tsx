"use client"

import { useCallback, useState } from "react"
import { resumeSubscription, skipNextDelivery } from "@lib/data/subscriptions"
import type {
  SubscriptionDetail as SubscriptionDetailData,
  SubscriptionOrderKind,
  SubscriptionOrderLike,
  SubscriptionPaymentMethodList,
} from "@lib/util/subscription-types"
import {
  formatCadence,
  formatRenewalDate,
  getAvailableActions,
  getSubscriptionDisplayState,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ActionForm from "./action-form"
import CancelSubscription from "./cancel-subscription"
import ChangeAddressForm from "./change-address-form"
import PastOrders from "./past-orders"
import PaymentMethods from "./payment-methods"
import StateBadge from "./state-badge"

type SubscriptionDetailProps = {
  subscription: SubscriptionDetailData
  paymentMethods: SubscriptionPaymentMethodList | null
  orders: Array<{ order: SubscriptionOrderLike; kind: SubscriptionOrderKind }>
  savedAddresses: HttpTypes.StoreCustomerAddress[]
  region: HttpTypes.StoreRegion
}

export default function SubscriptionDetail({
  subscription,
  paymentMethods,
  orders,
  savedAddresses,
  region,
}: SubscriptionDetailProps) {
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const onCancelled = useCallback((message: string) => setConfirmation(message), [])
  const current = confirmation ? { ...subscription, status: "cancelled", active_cancellation_case: null } : subscription
  const state = getSubscriptionDisplayState(current)
  const actions = getAvailableActions(current)
  const nextRenewal = formatRenewalDate(
    subscription.effective_next_renewal_at ?? subscription.next_renewal_at
  )
  const cancellationRequested = state === "cancellation_requested"

  // The detail response carries the current card; the list endpoint is the
  // fuller source, so fall back to the detail when the list failed to load.
  const methods =
    paymentMethods?.payment_methods ??
    (subscription.payment_method ? [subscription.payment_method] : [])

  return (
    <div className="flex flex-col gap-12 small:gap-16" data-testid="subscription-detail">
      <LocalizedClientLink
        href="/account/subscriptions"
        className="hover:text-ink underline underline-offset-4 w-fit transition-colors label-eyebrow"
      >
        All subscriptions
      </LocalizedClientLink>

      <header className="border-t border-mist pt-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-mist">
          <div>
            <h1 className="display text-storefront-section small:text-storefront-display">
              {subscription.product_title ?? "Subscription"}
            </h1>
            {subscription.variant_title && (
              <p className="mt-1 label-eyebrow">
                {subscription.variant_title}
              </p>
            )}
          </div>
          <StateBadge subscription={current} />
        </div>
        <dl className="grid grid-cols-1 small:grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="label-eyebrow">Delivered</dt>
            <dd className="mt-1 text-ink">{formatCadence(subscription)}</dd>
          </div>
          <div>
            <dt className="label-eyebrow">Next renewal</dt>
            <dd className="mt-1 text-ink" data-testid="next-renewal">
              {state === "paused"
                ? "Paused"
                : state === "cancelled"
                ? "None scheduled"
                : nextRenewal ?? "None scheduled"}
            </dd>
          </div>
          <div>
            <dt className="label-eyebrow">Reference</dt>
            <dd className="mt-1 text-ink text-storefront-small">
              {subscription.reference}
            </dd>
          </div>
        </dl>
        {subscription.skip_next_cycle && state === "active" && (
          <p className="font-sans text-xs bg-paper-deep px-3 py-2 text-ink">
            Your next delivery is skipped. Deliveries continue after that.
          </p>
        )}
      </header>

      {confirmation && (
        <p className="bg-paper-deep p-5 font-sans text-sm text-ink" role="status">{confirmation}</p>
      )}

      {cancellationRequested && (
        <div
          className="bg-paper-deep p-5 flex flex-col gap-2"
          role="status"
          data-testid="cancellation-requested"
        >
          <p className="editorial-heading text-storefront-mobile-heading">Cancellation requested</p>
          <p className="font-sans text-sm text-ink-soft leading-relaxed">
            Your earlier request is still open. Confirm cancellation below to stop future renewals.
          </p>
        </div>
      )}

      {state === "paused" && subscription.paused_for_payment && (
        <div
          className="bg-paper-deep p-5 flex flex-col gap-2"
          role="status"
          data-testid="paused-for-payment"
        >
          <p className="editorial-heading text-storefront-mobile-heading">Subscription paused</p>
          <p className="font-sans text-sm text-ink-soft leading-relaxed">
            We could not take the payment for your last refill, so we canceled that refill and paused
            your subscription. To start again, add a new card or choose a saved one below, then resume.
            Resuming does not charge you for the missed refill. The next refill follows your usual schedule.
          </p>
        </div>
      )}

      {(actions.skip || actions.pause || actions.resume) && (
        <section className="flex flex-col gap-4">
          <h2 className="editorial-heading text-storefront-mobile-heading">Manage deliveries</h2>
          <div className="flex flex-wrap gap-4">
            {actions.skip && (
              <ActionForm
                action={skipNextDelivery}
                subscriptionId={subscription.id}
                label="Skip next delivery"
                pendingLabel="Skipping…"
                data-testid="skip-next-delivery"
              />
            )}
            {actions.resume && (
              <ActionForm
                action={resumeSubscription}
                subscriptionId={subscription.id}
                label="Resume subscription"
                pendingLabel="Resuming…"
                variant="matcha"
                data-testid="resume-subscription"
              />
            )}
          </div>
        </section>
      )}

      {actions.editPayment && (
        <PaymentMethods
          subscriptionId={subscription.id}
          methods={methods}
          providerId={
            paymentMethods?.payment_provider_id ??
            subscription.payment_provider_id
          }
          recovery={subscription.payment_recovery}
          pastDue={state === "past_due"}
        />
      )}

      {actions.editAddress && (
        <section
          className="border-t border-mist pt-6 flex flex-col gap-4"
          data-testid="subscription-address"
        >
          <h2 className="editorial-heading text-storefront-mobile-heading">Delivery address</h2>
          <ChangeAddressForm
            subscriptionId={subscription.id}
            current={subscription.shipping_address}
            saved={savedAddresses}
            region={region}
          />
        </section>
      )}

      <PastOrders orders={orders} />

      {actions.cancel && (
        <CancelSubscription
          subscriptionId={subscription.id}
          canPause={actions.pause}
          onCancelled={onCancelled}
        />
      )}
    </div>
  )
}
