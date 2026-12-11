import { readOrderCode } from "@lib/util/order-number"
import { retrieveOrderSubscription } from "@lib/data/subscriptions"
import {
  buildSubscriptionConfirmationCopy,
  deriveFirstRenewalDate,
  formatRenewalDate,
  getItemCadence,
  getSubscriptionItems,
  isSubscriptionsEnabled,
} from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import SubscriptionSignIn from "@modules/account/components/subscription-sign-in"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type SubscriptionConfirmationProps = {
  order: HttpTypes.StoreOrder
  /** From the redirect after subscribing. Untrusted: validated on lookup. */
  subscriptionId: string | null
  /** True when no customer session is signed in. */
  guest: boolean
  /** Email-code sign-in enabled: guests verify the order email here instead of managing directly. */
  emailSignInEnabled?: boolean
}

/**
 * Shown on the confirmation page for a subscription order. The renewal date
 * comes from the subscription itself; if that cannot be read it is worked out
 * from the order date and cadence, and left out when neither is possible.
 */
export default async function SubscriptionConfirmation({
  order,
  subscriptionId,
  guest,
  emailSignInEnabled = false,
}: SubscriptionConfirmationProps) {
  if (!isSubscriptionsEnabled()) {
    return null
  }

  const [item] = getSubscriptionItems(order.items)
  if (!item) {
    return null
  }

  const subscription = await retrieveOrderSubscription({
    displayId: typeof order.display_id === "number" ? order.display_id : null,
    orderCode: readOrderCode(order),
    subscriptionId,
  }).catch(() => null)

  const itemCadence = getItemCadence(item)
  const effectiveCadence = subscription
    ? {
        frequency_interval: subscription.frequency_interval,
        frequency_value: subscription.frequency_value,
      }
    : itemCadence
  const nextDate =
    formatRenewalDate(
      subscription?.effective_next_renewal_at ?? subscription?.next_renewal_at
    ) ??
    (effectiveCadence
      ? formatRenewalDate(
          deriveFirstRenewalDate(new Date(order.created_at), effectiveCadence)
        )
      : null)

  const starterToRefill =
    item.variant?.sku === "GR-CM-T30" ||
    item.variant?.sku === "GR-HJ-T30" ||
    Boolean(
      item.variant_title?.includes("Tin") &&
        subscription?.variant_title?.includes("30g Refill") &&
        !subscription.variant_title.includes("Tin")
    )

  const managePath = subscription
    ? `/account/subscriptions/${subscription.id}`
    : "/account/subscriptions"

  return (
    <section
      className="flex flex-col gap-3 text-ink"
      data-testid="subscription-confirmation"
    >
      <p className="font-serif text-lg">Your subscription is set up.</p>
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        {buildSubscriptionConfirmationCopy({
          cadence: effectiveCadence,
          nextDate,
          starterToRefill,
        })}
      </p>
      {guest && emailSignInEnabled ? (
        <>
          <h2 className="font-sans text-sm font-medium text-ink">
            Verify your email to manage your subscription
          </h2>
          <p className="font-sans text-sm leading-relaxed text-ink-soft">
            Enter the code we email to the address on this order to sign in,
            then you can pause, skip or cancel deliveries and update the card
            your subscription renews with.
          </p>
          <SubscriptionSignIn
            mode="order"
            countryCode={order.currency_code?.toLowerCase() === "cad" ? "ca" : "us"}
            orderId={order.id}
            subscriptionId={subscription?.id}
            lockedEmail={order.email ?? undefined}
          />
        </>
      ) : (
        <LocalizedClientLink
          href={managePath}
          className="btn-ink w-fit"
          data-testid="manage-subscription-link"
        >
          Manage subscription
        </LocalizedClientLink>
      )}
    </section>
  )
}
