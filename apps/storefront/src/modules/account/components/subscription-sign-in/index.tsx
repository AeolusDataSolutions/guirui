"use client"

import {
  requestSubscriptionSignInCode,
  requestSubscriptionSignInCodeForOrder,
  retrySubscriptionCheckoutCartTransfer,
  verifySubscriptionSignInForAccount,
  verifySubscriptionSignInForCheckout,
  verifySubscriptionSignInForOrder,
} from "@lib/data/subscription-sign-in"
import {
  CODE_SENT_MESSAGE,
  TRANSFER_FAILED_MESSAGE,
} from "@lib/util/subscription-sign-in"
import LoginTemplate from "@modules/account/templates/login-template"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState, useEffect, useState } from "react"

export type SubscriptionSignInMode = "account" | "checkout" | "order"

type Props = {
  mode: SubscriptionSignInMode
  countryCode: string
  /** Post-sign-in destination for account/checkout modes. Order mode derives it server-side from the order. */
  destination?: string
  defaultEmail?: string
  cartTransferPending?: boolean
  /** Order mode: the order whose email the code is bound to. */
  orderId?: string
  subscriptionId?: string | null
  /** Order mode: the fixed order email shown instead of an editable input. */
  lockedEmail?: string
}

/**
 * Passwordless subscription sign-in. The same form backs subscription checkout
 * and the signed-out subscription management pages. Password sign-in stays
 * available through the existing LoginTemplate so registration is unchanged.
 */
export default function SubscriptionSignIn({
  mode,
  countryCode,
  destination,
  defaultEmail = "",
  cartTransferPending = false,
  orderId,
  subscriptionId,
  lockedEmail,
}: Props) {
  const isOrderMode = mode === "order"
  const requestFormAction = isOrderMode
    ? requestSubscriptionSignInCodeForOrder
    : requestSubscriptionSignInCode
  const verifyFormAction =
    mode === "checkout"
      ? verifySubscriptionSignInForCheckout
      : isOrderMode
        ? verifySubscriptionSignInForOrder
        : verifySubscriptionSignInForAccount

  const [requestState, requestAction] = useActionState(
    requestFormAction,
    null
  )
  const [verifyState, verifyAction] = useActionState(verifyFormAction, null)
  const [retryState, retryAction] = useActionState(
    retrySubscriptionCheckoutCartTransfer,
    null
  )

  const [email, setEmail] = useState(lockedEmail ?? defaultEmail)
  const [code, setCode] = useState("")
  const [codeSent, setCodeSent] = useState(false)
  const [sendCount, setSendCount] = useState(0)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (requestState?.state === "code_sent") {
      setEmail(requestState.email)
      setCodeSent(true)
      setSendCount((count) => count + 1)
    }
  }, [requestState])

  if (showPassword) {
    return (
      <div
        className="w-full flex flex-col gap-y-4"
        data-testid="subscription-password-sign-in"
      >
        <LoginTemplate />
        <button
          type="button"
          onClick={() => setShowPassword(false)}
          className="text-center font-sans text-xs text-ink-soft underline underline-offset-4 hover:text-matcha transition-colors"
        >
          Use a six-digit email code instead
        </button>
      </div>
    )
  }

  const transferFailure =
    retryState?.state === "transfer_failed"
      ? retryState
      : verifyState?.state === "transfer_failed"
        ? verifyState
        : null

  if (transferFailure || cartTransferPending) {
    return (
      <div
        className="w-full flex flex-col gap-y-4"
        data-testid="subscription-sign-in-transfer-failed"
      >
        <div
          role="alert"
          className="font-sans text-sm leading-relaxed text-ember bg-ember/10 border border-ember/30 p-4"
          data-testid="subscription-sign-in-transfer-error"
        >
          {transferFailure?.error || TRANSFER_FAILED_MESSAGE}
        </div>
        <form action={retryAction} className="w-full">
          <input
            type="hidden"
            name="email"
            value={transferFailure?.email ?? defaultEmail}
          />
          <input
            type="hidden"
            name="country_code"
            value={countryCode}
          />
          <input
            type="hidden"
            name="destination"
            value={transferFailure?.destination ?? destination}
          />
          <SubmitButton
            className="w-full"
            data-testid="subscription-sign-in-retry"
          >
            Try again
          </SubmitButton>
        </form>
        {retryState?.state === "error" && (
          <ErrorMessage
            error={retryState.error}
            data-testid="subscription-sign-in-retry-error"
          />
        )}
        <LocalizedClientLink href="/cart" className="text-center text-sm underline">
          Return to your cart
        </LocalizedClientLink>
      </div>
    )
  }

  const requestError =
    requestState?.state === "error" ? requestState.error : null
  const verifyError = verifyState?.state === "error" ? verifyState.error : null
  const statusMessage =
    sendCount > 1
      ? `${CODE_SENT_MESSAGE} Use the most recent code in your inbox.`
      : CODE_SENT_MESSAGE

  // Order mode carries only the order binding; the server derives the email
  // and the post-sign-in destination from the order itself.
  const orderFields = (
    <>
      <input type="hidden" name="order_id" value={orderId} />
      {subscriptionId ? (
        <input type="hidden" name="subscription_id" value={subscriptionId} />
      ) : null}
    </>
  )

  return (
    <div className="w-full flex flex-col" data-testid="subscription-sign-in">
      <div
        role="status"
        aria-live="polite"
        className="font-sans text-sm leading-relaxed"
        data-testid="subscription-sign-in-status"
      >
        {codeSent ? <p className="bg-paper-deep p-4 mb-4">{statusMessage}</p> : null}
      </div>

      {codeSent ? (
        <div className="w-full flex flex-col gap-y-4">
          <form
            action={verifyAction}
            className="w-full flex flex-col gap-y-4"
          >
            {isOrderMode ? (
              orderFields
            ) : (
              <>
                <input type="hidden" name="email" value={email} />
                <input type="hidden" name="country_code" value={countryCode} />
                <input type="hidden" name="destination" value={destination} />
              </>
            )}
            <Input
              label="Six-digit code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              data-testid="subscription-sign-in-code"
            />
            <ErrorMessage
              error={verifyError}
              data-testid="subscription-sign-in-verify-error"
            />
            <SubmitButton
              className="w-full"
              data-testid="subscription-sign-in-verify"
            >
              Verify and continue
            </SubmitButton>
          </form>

          <form action={requestAction} className="w-full">
            {isOrderMode ? (
              orderFields
            ) : (
              <input type="hidden" name="email" value={email} />
            )}
            <input type="hidden" name="country_code" value={countryCode} />
            <SubmitButton
              variant="secondary"
              className="w-full"
              data-testid="subscription-sign-in-resend"
            >
              Resend code
            </SubmitButton>
          </form>

          {requestError && (
            <ErrorMessage
              error={requestError}
              data-testid="subscription-sign-in-request-error"
            />
          )}

          {!isOrderMode && (
            <button
              type="button"
              onClick={() => {
                setCodeSent(false)
                setCode("")
                setSendCount(0)
              }}
              className="text-center font-sans text-xs text-ink-soft underline underline-offset-4 hover:text-matcha transition-colors"
            >
              Use a different email
            </button>
          )}
        </div>
      ) : (
        <form action={requestAction} className="w-full flex flex-col gap-y-4">
          {isOrderMode ? (
            <>
              {orderFields}
              <div className="flex w-full flex-col gap-1.5">
                <span className="label-eyebrow">Email</span>
                <p
                  className="font-sans text-base text-ink"
                  data-testid="subscription-sign-in-locked-email"
                >
                  {lockedEmail ?? email}
                </p>
              </div>
            </>
          ) : (
            <>
              <input type="hidden" name="country_code" value={countryCode} />
              <input type="hidden" name="destination" value={destination} />
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                data-testid="subscription-sign-in-email"
              />
            </>
          )}
          <ErrorMessage
            error={requestError}
            data-testid="subscription-sign-in-request-error"
          />
          <SubmitButton
            className="w-full"
            data-testid="subscription-sign-in-send"
          >
            Email me a code
          </SubmitButton>
        </form>
      )}

      <button
        type="button"
        onClick={() => setShowPassword(true)}
        className="text-center font-sans text-xs text-ink-soft underline underline-offset-4 hover:text-matcha transition-colors mt-5 pt-4 border-t border-mist"
        data-testid="subscription-sign-in-use-password"
      >
        Use password sign-in instead
      </button>
    </div>
  )
}
