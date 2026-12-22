import { Metadata } from "next"

import { brand } from "@lib/brand"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import { EmailLink } from "@modules/common/components/email-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import AmbassadorForm from "@modules/marketing/components/ambassador-form"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Matcha ambassador program | ${brand.name}`
  const description = `Share ${brand.name} with your community. Give friends 15% off their first order and earn 15% in cash. Join us today.`
  return {
    title,
    description,
    alternates: buildAlternates("/ambassadors", countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: "/ambassadors",
      countryCode,
    }),
  }
}

const listClass = "flex list-disc flex-col gap-3 pl-5"

export default function AmbassadorsPage() {
  return (
    <>
      <PageHeader
        title="It takes a village to raise a tea farm"
        intro={
          <>
            <p>
              Our matcha is grown and made by one family on Fanjing Mountain,
              in Guizhou. Most people discover it through someone they trust —
              customers, baristas, cooks and writers who already pour our tea
              and love sharing it.
            </p>
            <p className="mt-4">
              We are building our founding group of ambassadors across the
              United States and Canada, and we would love to hear from you.
            </p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              <a href="#join" className="underline underline-offset-4">
                Join us today
              </a>
              <LocalizedClientLink
                href="/ambassadors/status"
                className="underline underline-offset-4 text-ink-soft hover:text-ink"
              >
                Already an ambassador? Check your referrals and payouts
              </LocalizedClientLink>
            </p>
          </>
        }
      />

      <ContentRow title="How it works">
        <ul className={listClass}>
          <li>
            <strong>Your own code and link.</strong> Share a personal code and a
            30-day link (such as <code>{brand.domain}/us?ref=MEIQI15</code>)
            that applies your discount automatically, so friends can come back
            whenever they are ready.
          </li>
          <li>
            <strong>15% off for your friends.</strong> Every friend you refer
            gets 15% off their first retail order on {brand.domain}.
          </li>
          <li>
            <strong>15% in cash on every first order.</strong> Earn 15% of the
            net product subtotal on qualifying first orders, paid in cash rather
            than store credit.
          </li>
          <li>
            <strong>Monthly payouts.</strong> Commissions are totaled each month
            once orders clear the 30-day return window, and balances roll over
            with no expiration.
          </li>
        </ul>
      </ContentRow>

      <ContentRow title="Sharing with care">
        <ul className={listClass}>
          <li>
            <strong>Start from genuine love for the tea.</strong> You do not
            need a huge following — just an honest voice and people who trust
            your taste.
          </li>
          <li>
            <strong>Keep it transparent.</strong> Let your audience know you are
            an ambassador (such as &ldquo;#ad&rdquo; or
            &ldquo;#GuiruiAmbassador&rdquo;) wherever you share, in line with US
            and Canadian guidelines.
          </li>
          <li>
            <strong>Share in your own words.</strong> Talk about the flavor, the
            mountain and how you make your cup. Once you are welcomed in, we
            will send your starter tin, garden photos, copy notes and the full
            program details.
          </li>
        </ul>
      </ContentRow>

      <div id="join" className="scroll-mt-24">
        <ContentRow title="Join us today">
          <p>
            Tell us a little about yourself and where you share. A real person
            on our team reads every note and replies personally.
          </p>
          <AmbassadorForm />
        </ContentRow>
      </div>

      <ContentRow title="Questions">
        <p>
          Write to{" "}
          <EmailLink email={brand.email} className="underline underline-offset-4" />
          . A person on our team replies, usually within one business day.
        </p>
      </ContentRow>
    </>
  )
}
