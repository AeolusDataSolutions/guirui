"use client"

import {
  replaceStandingOrderCard,
  startCardSetup,
} from "@/lib/data/standing-orders"
import Button from "@/modules/common/components/button"
import { stripeAppearance } from "@/modules/checkout/components/payment-wrapper/stripe-wrapper"
import type { StandingOrder } from "@/types/standing-order"
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js"
import { loadStripe } from "@stripe/stripe-js"
import { useTranslations } from "next-intl"
import { useState } from "react"
import type { Controls } from "../shared/controls"
import Section from "../shared/section"
import StatusMessage from "../shared/status-message"

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : null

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
  const [secret, setSecret] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const begin = async () => {
    setStarting(true)
    setFailed(null)
    try {
      const result = await startCardSetup()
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
            onSaved={async (paymentMethodId) => {
              const ok = await controls.act(
                "card",
                () => replaceStandingOrderCard(order.id, paymentMethodId),
                t("done.cardReplaced")
              )
              if (ok) setSecret(null)
              return ok
            }}
            pending={controls.pending}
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
  pending,
}: {
  onSaved: (paymentMethodId: string) => Promise<boolean>
  onCancel: () => void
  pending: boolean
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
        confirmParams: { return_url: window.location.href },
      })
      const paymentMethod = setupIntent?.payment_method
      if (stripeError || typeof paymentMethod !== "string") {
        setError(stripeError?.message ?? t("failed"))
        return
      }
      await onSaved(paymentMethod)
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
          isLoading={working || pending}
          disabled={!stripe || !elements}
          data-testid="standing-order-card-save"
        >
          {t("save")}
        </Button>
        <Button type="button" variant="secondary" disabled={working || pending} onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  )
}
