import { readOrderCode } from "@lib/util/order-number"
import { listOrderSubscriptions } from "@lib/data/subscriptions"
import {
  buildSubscriptionConfirmationCopy,
  deriveFirstRenewalDate,
  formatRenewalDate,
  getItemCadence,
  getSubscriptionItems,
  isSubscriptionsEnabled,
  matchSubscriptionsToItems,
} from "@lib/util/subscriptions"
import type { SubscriptionDetail } from "@lib/util/subscription-types"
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

type SubscriptionLineItem = HttpTypes.StoreOrderLineItem

/**
 * Shown on the confirmation page for every subscription the order started.
 * The renewal date comes from the subscription itself; if that cannot be read
 * it is worked out from the order date and cadence, and left out when neither
 * is possible.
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

  const items = getSubscriptionItems(order.items)
  if (!items.length) {
    return null
  }

  const subscriptions = await listOrderSubscriptions({
    displayId: typeof order.display_id === "number" ? order.display_id : null,
    orderCode: readOrderCode(order),
    subscriptionId,
  }).catch(() => [])
  const paired = matchSubscriptionsToItems(items, subscriptions)
  const multiple = paired.length > 1

  return (
    <section
      className="flex flex-col gap-3 text-ink"
      data-testid="subscription-confirmation"
    >
      <p className="font-serif text-lg">
        {multiple
          ? "Your subscriptions are set up."
          : "Your subscription is set up."}
      </p>
      <div className="flex flex-col gap-6">
        {paired.map(({ item, subscription }, index) => (
          <SubscriptionBlock
            key={item.id ?? index}
            order={order}
            item={item}
            subscription={subscription}
            guest={guest}
            emailSignInEnabled={emailSignInEnabled}
            multiple={multiple}
            showVerifyForm={index === 0}
          />
        ))}
      </div>
    </section>
  )
}

function SubscriptionBlock({
  order,
  item,
  subscription,
  guest,
  emailSignInEnabled,
  multiple,
  showVerifyForm,
}: {
  order: HttpTypes.StoreOrder
  item: SubscriptionLineItem
  subscription: SubscriptionDetail | null
  guest: boolean
  emailSignInEnabled: boolean
  multiple: boolean
  showVerifyForm: boolean
}) {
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
    <div
      className={multiple ? "flex flex-col gap-3 border-t border-mist pt-4" : "flex flex-col gap-3"}
      data-testid="subscription-confirmation-block"
    >
      {multiple && (
        <p className="font-serif text-base">
          {item.product_title ?? item.title ?? "Subscription"}
        </p>
      )}
      <p className="font-sans text-sm text-ink-soft leading-relaxed">
        {buildSubscriptionConfirmationCopy({
          cadence: effectiveCadence,
          nextDate,
          starterToRefill,
        })}
      </p>
      {guest && emailSignInEnabled ? (
        showVerifyForm ? (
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
          <p className="font-sans text-sm leading-relaxed text-ink-soft">
            Verify your email above to manage this subscription.
          </p>
        )
      ) : (
        <LocalizedClientLink
          href={managePath}
          className="btn-ink w-fit"
          data-testid="manage-subscription-link"
        >
          Manage subscription
        </LocalizedClientLink>
      )}
    </div>
  )
}
