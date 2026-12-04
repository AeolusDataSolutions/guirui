import { Metadata } from "next"

import { brand } from "@lib/brand"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import AmbassadorForm from "@modules/marketing/components/ambassador-form"

export const metadata: Metadata = {
  title: `Ambassadors | ${brand.name}`,
  description: `Our ambassador pilot is small and hand-picked. Share ${brand.name} with friends, give them 15% off their first order and earn 15% in cash. Ask to join.`,
}

const listClass = "flex list-disc flex-col gap-3 pl-5"

export default function AmbassadorsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Ambassadors"
        title="It takes a village to raise a tea farm"
        intro={
          <>
            <p>
              Our matcha is grown and made by one family on Fanjing Mountain,
              in Guizhou. Most people hear about it from someone they trust.
              Ambassadors are those people: customers, baristas, cooks and
              writers who already pour our tea for friends and want to share
              it a little further.
            </p>
            <p className="mt-4">
              The pilot is small, hand-picked and open to people in the United
              States and Canada. The form below is a way to ask, not an
              automatic sign-up, and a person on our team replies to everyone.
            </p>
            <p className="mt-4">
              <a href="#ask-to-join" className="underline underline-offset-4">
                Ask to join the pilot
              </a>
            </p>
          </>
        }
      />

      <ContentRow label="The offer" title="How it works">
        <ul className={listClass}>
          <li>
            <strong>Your own code and link.</strong> A personal code and a
            link such as <code>{brand.domain}/us?ref=MEIQI15</code> that
            applies your code for your friends. It stays with them for 30
            days, so they don&apos;t have to buy right away.
          </li>
          <li>
            <strong>15% off for your friends.</strong> Your code takes 15% off
            a friend&apos;s first order on {brand.domain}. It works once per
            person: one ambassador discount per email address.
          </li>
          <li>
            <strong>15% in cash on those first orders.</strong> You earn 15%
            of the product subtotal after the discount. Shipping, tax, your
            own orders, wholesale orders and anything returned or refunded
            don&apos;t count. Cash, not store credit.
          </li>
          <li>
            <strong>Paid monthly.</strong> We count orders once a month, after
            each order&apos;s 30-day return window has closed. Balances roll
            over from month to month.
          </li>
        </ul>
      </ContentRow>

      <ContentRow label="What we look for" title="Sharing honestly">
        <ul className={listClass}>
          <li>
            <strong>People who already love the tea.</strong> You don&apos;t
            need a big following, just an honest voice and people who trust
            your taste.
          </li>
          <li>
            <strong>Clear disclosure.</strong> Always say you are an
            ambassador, with &ldquo;#ad&rdquo; or &ldquo;#GuiruiAmbassador&rdquo;,
            where people see it before they click. US and Canadian
            advertising rules require it, and it&apos;s the honest thing to
            do.
          </li>
          <li>
            <strong>Only what you&apos;ve tasted.</strong> Talk about taste,
            origin and how you make it. Your code isn&apos;t for coupon sites,
            paid search ads on our name or bulk messages.
          </li>
        </ul>
        <p className="mt-4">
          If you are invited into the pilot, we send the full terms before you
          start: payout minimums and methods, tax details, our wording guide
          and a tin to taste and photograph.
        </p>
      </ContentRow>

      <div id="ask-to-join" className="scroll-mt-24">
        <ContentRow label="Ask to join" title="Ask to join the pilot">
          <p>
            Tell us a little about yourself and where you share. We read every
            request and reply personally. Asking doesn&apos;t make you an
            ambassador, and we can&apos;t take everyone in this first group.
          </p>
          <AmbassadorForm />
        </ContentRow>
      </div>

      <ContentRow label="Questions" title="Questions">
        <p>
          Write to{" "}
          <a href={`mailto:${brand.email}`} className="underline underline-offset-4">
            {brand.email}
          </a>
          . A person on our team replies, usually within one business day.
        </p>
      </ContentRow>
    </>
  )
}
