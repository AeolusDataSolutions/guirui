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
  const state = getSubscriptionDisplayState(subscription)
  const actions = getAvailableActions(subscription)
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
    <div className="flex flex-col gap-10" data-testid="subscription-detail">
      <LocalizedClientLink
        href="/account/subscriptions"
        className="text-small-regular text-ink-muted underline underline-offset-4 w-fit"
      >
        All subscriptions
      </LocalizedClientLink>

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl-semi">
            {subscription.product_title ?? "Subscription"}
          </h1>
          <StateBadge subscription={subscription} />
        </div>
        {subscription.variant_title && (
          <p className="text-base-regular text-ink-muted">
            {subscription.variant_title}
          </p>
        )}
        <dl className="grid grid-cols-1 small:grid-cols-3 gap-3 text-base-regular">
          <div>
            <dt className="label-eyebrow">Delivered</dt>
            <dd>{formatCadence(subscription)}</dd>
          </div>
          <div>
            <dt className="label-eyebrow">Next renewal</dt>
            <dd data-testid="next-renewal">
              {state === "paused"
                ? "Paused"
                : state === "cancelled"
                ? "None scheduled"
                : nextRenewal ?? "None scheduled"}
            </dd>
          </div>
          <div>
            <dt className="label-eyebrow">Reference</dt>
            <dd>{subscription.reference}</dd>
          </div>
        </dl>
        {subscription.skip_next_cycle && state === "active" && (
          <p className="text-small-regular text-ink-muted">
            Your next delivery is skipped. Deliveries continue after that.
          </p>
        )}
      </header>

      {cancellationRequested && (
        <div
          className="border border-ink p-4 flex flex-col gap-2"
          role="status"
          data-testid="cancellation-requested"
        >
          <p className="text-base-semi">Cancellation requested</p>
          <p className="text-base-regular">
            We have your request and will confirm it by email. Until we do, your
            next renewal stays scheduled.
          </p>
        </div>
      )}

      {(actions.skip || actions.pause || actions.resume) && (
        <section className="flex flex-col gap-4">
          <h2 className="text-large-semi">Manage deliveries</h2>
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
                variant="ink"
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
          className="flex flex-col gap-4"
          data-testid="subscription-address"
        >
          <h2 className="text-large-semi">Delivery address</h2>
          <ChangeAddressForm
            subscriptionId={subscription.id}
            current={subscription.shipping_address}
            saved={savedAddresses}
            region={region}
          />
        </section>
      )}

      <PastOrders orders={orders} />

      {actions.cancel && !cancellationRequested && (
        <CancelSubscription
          subscriptionId={subscription.id}
          canPause={actions.pause}
        />
      )}
    </div>
  )
}
