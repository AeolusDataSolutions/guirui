import {
  resolveAmbassadorStatus,
  type AmbassadorStatusFailure,
} from "@lib/data/ambassador-status"
import { supportEmail } from "@lib/policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import AmbassadorStatusView from "@modules/marketing/components/ambassador-status-view"
import { Metadata } from "next"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Your ambassador status | Guirui Matcha",
  robots: { index: false, follow: false },
}

const FAILURE_COPY: Record<
  AmbassadorStatusFailure,
  { heading: string; body: string }
> = {
  expired: {
    heading: "This status link has expired.",
    body: "Status links expire after 24 hours. Request a fresh link below.",
  },
  invalid: {
    heading: "We could not open this status link.",
    body: "The link is invalid or incomplete. Request a fresh link below.",
  },
  unavailable: {
    heading: "We could not load your status right now.",
    body: `Something went wrong on our side. Please try again in a few minutes, or email ${supportEmail}.`,
  },
}

export default async function AmbassadorStatusTokenPage(props: {
  params: Promise<{ countryCode: string; token: string }>
}) {
  const { token } = await props.params
  const result = await resolveAmbassadorStatus(token)

  if (!result.ok) {
    const copy = FAILURE_COPY[result.reason]
    return (
      <div className="bg-paper py-16 small:py-24">
        <div className="content-container">
          <div
            className="max-w-2xl flex flex-col gap-5"
            data-testid={`ambassador-status-${result.reason}`}
          >
            <h1 className="display text-storefront-section small:text-storefront-display">
              {copy.heading}
            </h1>
            <p className="font-sans text-sm leading-relaxed text-ink-soft">
              {copy.body}
            </p>
            <div>
              <LocalizedClientLink href="/ambassadors/status" className="btn-ink">
                Request a new status link
              </LocalizedClientLink>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={`Hi ${result.data.ambassador.name.split(/\s+/)[0] || "there"}`}
        intro={
          <p>
            Here is your current referral activity, accrued balance, and payout
            history.
          </p>
        }
      />

      <ContentRow title="Overview">
        <AmbassadorStatusView data={result.data} />
      </ContentRow>
    </>
  )
}
