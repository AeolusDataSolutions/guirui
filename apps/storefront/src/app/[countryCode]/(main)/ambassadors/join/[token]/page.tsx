import {
  resolveAmbassadorInvite,
  type AmbassadorInviteFailure,
} from "@lib/data/ambassador-onboarding"
import { supportEmail } from "@lib/policies"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import AmbassadorOnboardingForm from "@modules/marketing/components/ambassador-onboarding-form"
import { Metadata } from "next"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Complete your ambassador setup | Guirui Matcha",
  robots: { index: false, follow: false },
}

const FAILURE_COPY: Record<
  AmbassadorInviteFailure,
  { heading: string; body: string }
> = {
  expired: {
    heading: "This invitation link has expired.",
    body: `Invitation links stay open for 30 days. Email ${supportEmail} and we will send you a fresh link.`,
  },
  invalid: {
    heading: "We could not open this invitation link.",
    body: `The link is invalid or no longer active. Check that you opened the full link from your email, or write to ${supportEmail} and we will help.`,
  },
  unavailable: {
    heading: "We could not open your setup page right now.",
    body: `Something went wrong on our side. Please try again in a few minutes, or email ${supportEmail}.`,
  },
}

export default async function AmbassadorJoinPage(props: {
  params: Promise<{ countryCode: string; token: string }>
}) {
  const { token } = await props.params
  const result = await resolveAmbassadorInvite(token)

  if (!result.ok) {
    const copy = FAILURE_COPY[result.reason]
    return (
      <div className="bg-paper py-16 small:py-24">
        <div className="content-container">
          <div
            className="max-w-2xl flex flex-col gap-5"
            data-testid={`ambassador-invite-${result.reason}`}
          >
            <h1 className="display text-storefront-section small:text-storefront-display">
              {copy.heading}
            </h1>
            <p className="font-sans text-sm leading-relaxed text-ink-soft">
              {copy.body}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Welcome to the ambassador pilot"
        intro={
          <p>
            Choose your referral code, confirm where we should send your
            monthly payouts, and tell us where to ship your starter tin.
          </p>
        }
      />

      <ContentRow title="Your setup">
        <AmbassadorOnboardingForm token={token} invite={result.data} />
      </ContentRow>
    </>
  )
}
