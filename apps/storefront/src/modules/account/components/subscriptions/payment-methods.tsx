import { retryPayment, selectPaymentMethod } from "@lib/data/subscriptions"
import { supportEmail } from "@lib/policies"
import type {
  PaymentRecovery,
  SubscriptionPaymentMethod,
} from "@lib/util/subscription-types"
import ActionForm from "./action-form"

type PaymentMethodsProps = {
  subscriptionId: string
  methods: SubscriptionPaymentMethod[]
  providerId: string | null
  recovery: PaymentRecovery | null
  pastDue: boolean
}

function describeCard(method: SubscriptionPaymentMethod): string {
  const brand = method.brand
    ? method.brand.charAt(0).toUpperCase() + method.brand.slice(1)
    : "Card"
  const last4 = method.last4 ? ` ending ${method.last4}` : ""
  return `${brand}${last4}`
}

function describeExpiry(method: SubscriptionPaymentMethod): string | null {
  if (method.exp_month === null || method.exp_year === null) {
    return null
  }
  const month = String(method.exp_month).padStart(2, "0")
  return `Expires ${month}/${String(method.exp_year).slice(-2)}`
}

export default function PaymentMethods({
  subscriptionId,
  methods,
  providerId,
  recovery,
  pastDue,
}: PaymentMethodsProps) {
  return (
    <section
      id="payment"
      className="flex flex-col gap-4 scroll-mt-24"
      data-testid="subscription-payment"
    >
      <h2 className="text-large-semi">Payment method</h2>

      {pastDue && (
        <div
          className="border border-rose-600 p-4 flex flex-col gap-3"
          role="alert"
          data-testid="payment-recovery"
        >
          <p className="text-base-semi">We could not take your last payment.</p>
          <p className="text-base-regular">
            Your card may have been declined or may have expired. Choose a
            working card below, then retry the payment.
            {recovery?.last_error_message
              ? ` Reason from the bank: ${recovery.last_error_message}.`
              : ""}
          </p>
          {recovery && recovery.attempt_count !== null && (
            <p className="text-small-regular text-ink-muted">
              Attempt {recovery.attempt_count}
              {recovery.max_attempts !== null
                ? ` of ${recovery.max_attempts}`
                : ""}
              .
            </p>
          )}
          {recovery?.retry_eligible && (
            <ActionForm
              action={retryPayment}
              subscriptionId={subscriptionId}
              label="Retry payment"
              pendingLabel="Retrying…"
              variant="ink"
              data-testid="retry-payment-button"
            />
          )}
        </div>
      )}

      {methods.length === 0 ? (
        <p className="text-base-regular text-ink-muted">
          No saved cards found for this subscription.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {methods.map((method) => {
            const expiry = describeExpiry(method)
            return (
              <li
                key={method.id}
                className="border border-rule p-4 flex flex-wrap items-center justify-between gap-3"
                data-testid="payment-method"
              >
                <div className="flex flex-col">
                  <span className="text-base-semi">{describeCard(method)}</span>
                  {expiry && (
                    <span className="text-small-regular text-ink-muted">
                      {expiry}
                    </span>
                  )}
                </div>
                {method.is_current ? (
                  <span className="label-box">Current</span>
                ) : (
                  <ActionForm
                    action={selectPaymentMethod}
                    subscriptionId={subscriptionId}
                    label="Use this card"
                    pendingLabel="Saving…"
                    data-testid="select-payment-method"
                  >
                    <input
                      type="hidden"
                      name="payment_method_id"
                      value={method.id}
                    />
                    {providerId && (
                      <input
                        type="hidden"
                        name="provider_id"
                        value={providerId}
                      />
                    )}
                  </ActionForm>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <p className="text-small-regular text-ink-muted">
        A new card is saved when you subscribe. To add one, email{" "}
        <a className="underline" href={`mailto:${supportEmail}`}>
          {supportEmail}
        </a>
        .
      </p>
    </section>
  )
}
