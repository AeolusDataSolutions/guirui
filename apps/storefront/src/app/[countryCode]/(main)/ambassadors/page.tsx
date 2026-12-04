import { Metadata } from "next"

import { brand } from "@lib/brand"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import AmbassadorForm from "@modules/marketing/components/ambassador-form"

export const metadata: Metadata = {
  title: `Ambassadors | ${brand.name}`,
  description: `Our ambassador pilot is small and hand-picked. Share ${brand.name} with friends, give them 15% off and earn 15% of what they spend, paid in cash. Ask to join.`,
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
              The pilot is small and hand-picked. The form below is a way to
              ask, not an automatic sign-up, and a person on our team replies
              to everyone. These are the whole terms, in plain words.
            </p>
            <p className="mt-4">
              <a href="#ask-to-join" className="underline underline-offset-4">
                Ask to join the pilot
              </a>
            </p>
          </>
        }
      />

      <ContentRow label="The offer" title="What you get">
        <ul className={listClass}>
          <li>
            <strong>Your own code and link.</strong> A code such as{" "}
            <code>MEIQI15</code> and a link such as{" "}
            <code>{brand.domain}/us?ref=MEIQI15</code>. The link applies the
            code for your friends. It stays with them for 30 days, so they
            don&apos;t have to buy right away.
          </li>
          <li>
            <strong>15% off for the people you share with.</strong> The code
            takes 15% off their first ambassador order at checkout. It works
            once per person: one ambassador discount per email address.
          </li>
          <li>
            <strong>15% of what they spend, paid in cash.</strong> You earn
            15% of the net order value. Net means the product subtotal after
            the discount. It does not include shipping, tax, or anything that
            is returned or refunded. Cash, not store credit.
          </li>
          <li>
            <strong>A starter kit.</strong> A tin or a Flight to taste and
            photograph, plus photos and stories from the garden that you can
            use.
          </li>
        </ul>
      </ContentRow>

      <ContentRow label="Payouts" title="How you get paid">
        <ul className={listClass}>
          <li>We count your orders once a month.</li>
          <li>
            An order earns commission once its 30-day return window has
            closed. An order delivered on 10 March is counted in the payout
            after 9 April.
          </li>
          <li>
            We pay when you have earned <strong>US$25 / C$35 or more</strong>.
            Smaller balances roll over to the next month and never expire
            while the programme runs.
          </li>
          <li>
            <strong>United States:</strong> we pay by PayPal. Before your
            first payout we need a completed W-9. If what we pay you in a year
            reaches the IRS reporting threshold, we send you a 1099. You
            handle your own taxes. The payer is Easterlies Trading LLC, the
            importer and seller of {brand.name} in the US.
          </li>
          <li>
            <strong>Canada:</strong> we pay by Interac e-Transfer. You report
            the income yourself. The payer is Easterlies Consulting until
            Easterlies Trading Corp. takes over the Canadian business. We
            will tell you when that happens.
          </li>
        </ul>
      </ContentRow>

      <ContentRow label="Commission" title="What doesn't earn commission">
        <ul className={listClass}>
          <li>Your own orders, or orders for your household.</li>
          <li>
            Wholesale orders. Café staff are welcome as ambassadors, but only
            retail orders on {brand.domain} count.
          </li>
          <li>
            Orders that are cancelled, returned or refunded, in whole or in
            part. Only the part that is kept counts.
          </li>
          <li>Orders that used another discount code instead of yours.</li>
        </ul>
      </ContentRow>

      <ContentRow label="Honesty" title="Sharing honestly">
        <ul className={listClass}>
          <li>
            <strong>Always say you are an ambassador.</strong> Use
            &ldquo;#ad&rdquo;, &ldquo;#GuiruiAmbassador&rdquo; or &ldquo;I&apos;m
            a Guirui ambassador&rdquo; where people will see it before they
            click: in the caption or on the video, not hidden in the comments.
            US and Canadian advertising law require this, and it&apos;s the
            honest thing to do.
          </li>
          <li>
            <strong>Talk about taste, origin and how you make it.</strong>{" "}
            Don&apos;t say our matcha treats, cures, prevents or detoxes
            anything, or makes anyone healthier. Don&apos;t call it organic,
            lab-tested, stone-ground or &ldquo;the only UNESCO matcha&rdquo;.
            If you&apos;re unsure, ask us, or use our wording from the starter
            kit.
          </li>
          <li>
            <strong>Only say what you&apos;ve seen or tasted.</strong> No
            made-up reviews, no posing as a customer who isn&apos;t you.
          </li>
          <li>
            <strong>Places your code doesn&apos;t go:</strong> coupon and deal
            sites, paid search ads on &ldquo;Guirui&rdquo; or &ldquo;Guirui
            Matcha&rdquo;, spam or bulk messages, and Guirui&apos;s own pages
            or reviews.
          </li>
          <li>
            Use our name and photos only to talk about Guirui, and don&apos;t
            change our logo.
          </li>
        </ul>
      </ContentRow>

      <ContentRow label="The small print" title="Leaving, or changing the terms">
        <ul className={listClass}>
          <li>
            You can stop at any time by telling us. We pay what you&apos;ve
            earned on orders whose return window has closed, even if it&apos;s
            under US$25 / C$35.
          </li>
          <li>
            We can end the pilot, or one ambassador&apos;s place in it, with
            30 days&apos; notice. If we end someone&apos;s place because they
            broke the rules above, we can withhold the commission on the
            orders involved.
          </li>
          <li>
            If we change these terms, we tell you first. The change applies
            only to orders placed after it.
          </li>
        </ul>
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
          . A person in our team replies, usually within one business day.
        </p>
      </ContentRow>

    </>
  )
}
