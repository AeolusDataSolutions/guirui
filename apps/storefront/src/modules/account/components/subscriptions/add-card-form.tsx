"use client"

import useRefreshOnSuccess from "@lib/hooks/use-refresh-on-success"
import { selectPaymentMethod, startSubscriptionCardSetup } from "@lib/data/subscriptions"
import { STRIPE_APPEARANCE, stripeForProvider } from "@lib/stripe"
import type { SubscriptionActionState } from "@lib/util/subscription-types"
import { cardSetupStep, returnedSetupSecret } from "@lib/util/subscription-card"
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js"
import { useEffect, useRef, useState } from "react"

const IDLE: SubscriptionActionState = { status: "idle", message: null, error: null }
const DECLINED = "Your card was not saved. Try again."

type AddCardFormProps = {
  subscriptionId: string
  /** The Stripe provider the subscription already pays with (Canada or US). */
  providerId: string
}

/**
 * Saves a new card for a subscription's renewals. Stripe confirms the card on
 * its own form (3-D Secure may send the buyer to the bank and back here); the
 * confirmed card is then applied with selectPaymentMethod, which moves every
 * subscription on the same old card.
 */
export default function AddCardForm({ subscriptionId, providerId }: AddCardFormProps) {
  const { promise: stripePromise } = stripeForProvider(providerId)
  const [open, setOpen] = useState(false)
  const [secret, setSecret] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState<SubscriptionActionState>(IDLE)
  const returned = useRef(false)
  useRefreshOnSuccess(applied)

  const apply = async (paymentMethodId: string) => {
    const form = new FormData()
    form.set("subscription_id", subscriptionId)
    form.set("payment_method_id", paymentMethodId)
    form.set("provider_id", providerId)
    const result = await selectPaymentMethod(IDLE, form)
    setApplied(result)
    if (result.status === "success") {
      setSecret(null)
      setOpen(false)
    } else {
      setError(result.error ?? DECLINED)
    }
  }

  // The bank sent the buyer back with the SetupIntent in the address: read it, then apply it.
  useEffect(() => {
    if (returned.current || !stripePromise) return
    const clientSecret = returnedSetupSecret(window.location.search, subscriptionId)
    if (!clientSecret) return
    returned.current = true
    window.history.replaceState(null, "", window.location.pathname)
    setOpen(true)
    stripePromise
      .then((stripe) => stripe?.retrieveSetupIntent(clientSecret))
      .then(async (result) => {
        const step = cardSetupStep(result?.setupIntent?.status, result?.setupIntent?.payment_method)
        if (step.action === "save") await apply(step.paymentMethodId)
        else setError(DECLINED)
      })
      .catch(() => setError(DECLINED))
    // Runs once, on the page Stripe sent the buyer back to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const begin = async () => {
    setStarting(true)
    setError(null)
    try {
      const result = await startSubscriptionCardSetup(subscriptionId)
      if (!result.ok) {
        setError(result.message)
      } else if (result.providerId !== providerId) {
        setError("This card form does not match the Stripe account of your subscription.")
      } else {
        setSecret(result.clientSecret)
        setOpen(true)
      }
    } catch {
      setError("Something went wrong. Try again.")
    } finally {
      setStarting(false)
    }
  }

  // Without a Stripe key for this account there is no card form to offer.
  if (!stripePromise) return null

  if (!open) {
    return (
      <div className="flex flex-col gap-3 border-t border-mist pt-5">
        <button
          type="button"
          className="btn-secondary w-fit"
          disabled={starting}
          onClick={begin}
          data-testid="add-card-button"
        >
          {starting ? "Opening…" : "Add a card"}
        </button>
        {error && (
          <p role="alert" className="break-words text-storefront-small text-ember">
            {error}
          </p>
        )}
        {applied.status === "success" && applied.message && (
          <p className="text-storefront-small text-ink">{applied.message}</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 border-t border-mist pt-5" data-testid="add-card-form">
      <p className="font-sans text-sm font-medium text-ink">Add a card</p>
      {secret ? (
        <Elements
          key={secret}
          stripe={stripePromise}
          options={{ clientSecret: secret, appearance: STRIPE_APPEARANCE }}
        >
          <SetupForm
            subscriptionId={subscriptionId}
            onCancel={() => {
              setSecret(null)
              setError(null)
              setOpen(false)
            }}
            onConfirmed={apply}
          />
        </Elements>
      ) : (
        <p className="break-words text-storefront-small text-ink-muted">Opening the card form…</p>
      )}
      {error && (
        <p role="alert" className="break-words text-storefront-small text-ember">
          {error}
        </p>
      )}
    </div>
  )
}

function SetupForm({
  subscriptionId,
  onConfirmed,
  onCancel,
}: {
  subscriptionId: string
  onConfirmed: (paymentMethodId: string) => Promise<void>
  onCancel: () => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!stripe || !elements) return
    setWorking(true)
    setError(null)
    try {
      const { error: stripeError, setupIntent } = await stripe.confirmSetup({
        elements,
        redirect: "if_required",
        confirmParams: {
          return_url: `${window.location.origin}${window.location.pathname}?card_for=${encodeURIComponent(subscriptionId)}`,
        },
      })
      const step = cardSetupStep(setupIntent?.status, setupIntent?.payment_method)
      if (stripeError || step.action !== "save") {
        setError(stripeError?.message ?? DECLINED)
        return
      }
      await onConfirmed(step.paymentMethodId)
    } catch {
      setError(DECLINED)
    } finally {
      setWorking(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <PaymentElement />
      {error && (
        <p role="alert" className="break-words text-storefront-small text-ember">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-ink w-fit" disabled={!stripe || !elements || working}>
          {working ? "Saving…" : "Save card"}
        </button>
        <button type="button" className="btn-secondary w-fit" disabled={working} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
