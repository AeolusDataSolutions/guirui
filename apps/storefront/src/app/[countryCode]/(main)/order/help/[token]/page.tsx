import type { Metadata } from "next"
import { redirect } from "next/navigation"
import {
  retrieveOrderLink,
  type OrderLinkFailure,
} from "@lib/data/order-help"
import { supportEmail } from "@lib/policies"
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
    <div
      className="flex flex-col gap-y-4 max-w-xl py-12"
      data-testid="order-help-invalid"
      data-reason={reason}
    >
      <h1 className="text-2xl-semi">{copy.heading}</h1>
      <p className="text-base-regular">{copy.body}</p>
      <p className="text-base-regular">
        Email{" "}
        <a className="underline" href={`mailto:${supportEmail}`}>
          {supportEmail}
        </a>{" "}
        with your order number.
      </p>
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
    <div className="flex flex-col py-12 w-full">
      <GuestOrderView token={token} view={result.link} />
    </div>
  )
}
