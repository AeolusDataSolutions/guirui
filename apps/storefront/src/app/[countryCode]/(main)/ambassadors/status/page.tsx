import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import AmbassadorStatusRequestForm from "@modules/marketing/components/ambassador-status-request-form"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Ambassador status | Guirui Matcha",
  robots: { index: false, follow: false },
}

export default function AmbassadorStatusRequestPage() {
  return (
    <>
      <PageHeader
        title="Check your referrals and payouts"
        intro={
          <p>
            Enter the email address on your ambassador account and we&rsquo;ll
            send you a private 24-hour link — no password needed.
          </p>
        }
      />

      <ContentRow title="Send your link">
        <AmbassadorStatusRequestForm />
      </ContentRow>
    </>
  )
}
