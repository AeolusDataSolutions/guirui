import type { Metadata } from "next"
import { redirect } from "next/navigation"
import {
  retrieveOrderLink,
  type OrderLinkFailure,
} from "@lib/data/order-help"
import { supportEmail } from "@lib/policies"
import { Eyebrow } from "@modules/common/components/label"
import GuestOrderView from "@modules/order/components/guest-order-view"

type Props = {
  params: Promise<{ countryCode: string; token: string }>
}

export const metadata: Metadata = {
  title: "Order help",
  description: "Track your order and get help with it.",
  robots: { index: false, follow: false },
}

const FAILURE_COPY: Record<OrderLinkFailure, { heading: string; body: string }> = {
  expired: {
    heading: "This link has expired",
    body: "Open your order from the latest email we sent you, or write to us and we will help you find it.",
  },
  invalid: {
    heading: "This link is not valid",
    body: "Check that you opened the full link from your email, or write to us and we will help you find your order.",
  },
  unavailable: {
    heading: "We could not open this order",
    body: "Something went wrong on our side. Please try again in a few minutes.",
  },
}

const InvalidLink = ({ reason }: { reason: OrderLinkFailure }) => {
  const copy = FAILURE_COPY[reason]

  return (
    <div className="bg-paper py-12 small:py-20">
      <div className="content-container">
        <div
          className="bg-paper-light border border-mist p-7 small:p-10 flex flex-col gap-y-4 max-w-xl"
          data-testid="order-help-invalid"
          data-reason={reason}
        >
          <Eyebrow>Order Help</Eyebrow>
          <h1 className="editorial-heading text-3xl">{copy.heading}</h1>
          <p className="font-sans text-sm text-ink-soft leading-relaxed">
            {copy.body}
          </p>
          <p className="font-sans text-sm text-ink-soft">
            Email{" "}
            <a
              className="underline underline-offset-4 text-ink hover:text-matcha transition-colors"
              href={`mailto:${supportEmail}`}
            >
              {supportEmail}
            </a>{" "}
            with your order number.
          </p>
        </div>
      </div>
    </div>
  )
}

export default async function GuestOrderHelpPage(props: Props) {
  const { countryCode, token } = await props.params
  const result = await retrieveOrderLink(token)

  if (!result.ok) {
    return <InvalidLink reason={result.reason} />
  }

  if (result.link.kind === "review") {
    redirect(`/${countryCode}/review/${token}`)
  }

  return (
    <div className="bg-paper py-10 small:py-16">
      <div className="content-container flex flex-col w-full">
        <GuestOrderView token={token} view={result.link} />
      </div>
    </div>
  )
}
