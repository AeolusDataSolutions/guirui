"use client"

import {
  replaceStandingOrderCard,
  startCardSetup,
} from "@/lib/data/standing-orders"
import { cardSetupStep } from "@/lib/util/standing-order"
import Button from "@/modules/common/components/button"
import { stripeAppearance } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import type { StandingOrder } from "@/types/standing-order"
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js"
import { canadaStripeProviderId } from "@/lib/constants"
import { stripeForProvider } from "@/lib/stripe"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"
import type { Controls } from "../shared/controls"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"

const capitalized = (brand: string): string =>
  brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : brand

/** The card the standing order is charged to, and a Stripe form to replace it. */
export default function CardForm({
  order,
  editable,
  controls,
}: {
  order: StandingOrder
  editable: boolean
  controls: Controls
}) {
  const t = useTranslations("StandingOrder.account")
  const { promise: stripePromise } = stripeForProvider(
    order.uses_canadian_stripe ? canadaStripeProviderId : undefined
  )
  const [secret, setSecret] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const returned = useRef(false)

  const save = async (paymentMethodId: string) => {
    const ok = await controls.act(
      "card",
      () => replaceStandingOrderCard(order.id, paymentMethodId),
      t("done.cardReplaced")
    )
    if (ok) setSecret(null)
    return ok
  }

  // A card that needed the bank's own page (3-D Secure) comes back to this
  // page with the SetupIntent in the address: read its status, then save it.
  useEffect(() => {
    if (returned.current || !stripePromise) return
    const query = new URLSearchParams(window.location.search)
    const clientSecret = query.get("setup_intent_client_secret")
    if (!clientSecret) return
    returned.current = true
    window.history.replaceState(null, "", window.location.pathname)
    stripePromise
      .then((stripe) => stripe?.retrieveSetupIntent(clientSecret))
      .then(async (result) => {
        const step = cardSetupStep(
          result?.setupIntent?.status,
          result?.setupIntent?.payment_method
        )
        if (step.action === "save") await save(step.paymentMethodId)
        else setFailed(t("card.failed"))
      })
      .catch(() => setFailed(t("card.failed")))
    // Runs once, on the page that Stripe sent the buyer back to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const begin = async () => {
    setStarting(true)
    setFailed(null)
    try {
      const result = await startCardSetup(order.id)
      if (result.ok) setSecret(result.data)
      else setFailed(result.message ?? t("error"))
    } catch {
      setFailed(t("error"))
    } finally {
      setStarting(false)
    }
  }

  return (
    <Section title={t("card.heading")} testId="standing-order-card">
      <p className="break-words text-ink" data-testid="standing-order-card-current">
        {order.card
          ? t("card.current", {
              brand: capitalized(order.card.brand ?? ""),
              last4: order.card.last4,
            })
          : t("card.none")}
      </p>
      {editable && !secret && (
        <div>
          {stripePromise ? (
            <Button
              type="button"
              variant="secondary"
              isLoading={starting}
              onClick={begin}
              data-testid="standing-order-card-replace"
            >
              {t("card.replace")}
            </Button>
          ) : (
            <p className="break-words text-storefront-small text-ink-muted">{t("card.unavailable")}</p>
          )}
        </div>
      )}
      {secret && stripePromise && (
        <Elements
          key={secret}
          stripe={stripePromise}
          options={{ clientSecret: secret, appearance: stripeAppearance }}
        >
          <SetupForm
            onCancel={() => setSecret(null)}
            onSaved={save}
            busy={controls.busy !== null}
          />
        </Elements>
      )}
      {failed && (
        <p role="alert" className="break-words text-storefront-small text-ember">
          {failed}
        </p>
      )}
      <StatusMessage scope="card" status={controls.status} />
    </Section>
  )
}

function SetupForm({
  onSaved,
  onCancel,
  busy,
}: {
  onSaved: (paymentMethodId: string) => Promise<boolean>
  onCancel: () => void
  busy: boolean
}) {
  const t = useTranslations("StandingOrder.account.card")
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
          return_url: `${window.location.origin}${window.location.pathname}`,
        },
      })
      const step = cardSetupStep(setupIntent?.status, setupIntent?.payment_method)
      if (stripeError || step.action !== "save") {
        setError(stripeError?.message ?? t("failed"))
        return
      }
      await onSaved(step.paymentMethodId)
    } catch {
      setError(t("failed"))
    } finally {
      setWorking(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-y-3"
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
        <Button
          type="submit"
          isLoading={working || busy}
          disabled={!stripe || !elements}
          data-testid="standing-order-card-save"
        >
          {t("save")}
        </Button>
        <Button type="button" variant="secondary" disabled={working || busy} onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  )
}
