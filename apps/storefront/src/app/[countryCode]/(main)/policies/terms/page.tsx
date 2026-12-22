// No lawyer has reviewed these terms. California law and no arbitration clause are
// a conservative default for a California LLC selling to consumers; confirm them
// (including US/CA and Canadian auto-renewal disclosures and cancellation rules)
// with counsel. The seller's street address comes from brand.seller.address.
import { Metadata } from "next"

import { brand } from "@lib/brand"
import {
  policiesUpdated,
  policyPaths,
  sellerLine,
  shippingPolicy,
  supportEmail,
} from "@lib/policies"
import { EmailLink } from "@modules/common/components/email-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Terms of service | ${brand.name}`
  const description = `The terms for ordering from ${brand.name}, including prices, shipping, our returns promise and how we handle reviews.`
  return {
    title,
    description,
    alternates: buildAlternates(policyPaths.terms, countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: policyPaths.terms,
      countryCode,
    }),
  }
}

export default function TermsPage() {
  return (
    <>
      <PageHeader
        title="Terms of sale"
        intro={
          <>
            <p>
              These terms apply when you place an order with {brand.name} or use
              this website. By placing an order you agree to them.
            </p>
            <p className="mt-3 text-storefront-small text-ink-muted">
              Effective {policiesUpdated}.
            </p>
          </>
        }
      />

      <ContentRow title="Who you buy from">
        <p>
          You are buying from {sellerLine}, which sells {brand.name}. Email{" "}
          <EmailLink email={supportEmail} className="underline underline-offset-4" />{" "}
          and we&apos;ll send you our legal name, address and returns policy.
        </p>
      </ContentRow>

      <ContentRow title="Placing an order">
        <p>
          You need to be 18 or older to order, or have a parent or guardian order
          for you.
        </p>
        <p>
          An order is accepted when we confirm payment and send your order
          confirmation. Until then, your cart is only a request. We can decline
          or cancel an order if we find a pricing or stock error, and we will refund
          any payment taken for it.
        </p>
      </ContentRow>

      <ContentRow title="What you pay">
        <p>
          Prices are shown in US dollars or Canadian dollars at checkout. Sales tax
          and any duties or taxes are shown at checkout where we can calculate them.
          The price you see includes every fee we charge. Shipping, taxes and import
          duties are the only additions. On orders to Canada, the carrier may collect
          duties or taxes we couldn&apos;t calculate when the parcel arrives.
        </p>
      </ContentRow>

      <ContentRow title="Delivery">
        <p>{shippingPolicy.processing}</p>
        <p>{shippingPolicy.freeShippingLine}</p>
        <p>
          Your order is at our risk until it is delivered to the address you gave
          us. Tell us promptly if a parcel is damaged or missing so we can make it right.
        </p>
      </ContentRow>

      <ContentRow title="Returns and refunds">
        <p>
          How returns and refunds work is on our{" "}
          <LocalizedClientLink href={policyPaths.returns} className="underline underline-offset-4">
            Returns page
          </LocalizedClientLink>
          . That page is part of these terms.
        </p>
      </ContentRow>

      <ContentRow title="Subscriptions and automatic renewals">
        <p>
          If you choose a subscription option at checkout, your order renews
          automatically on the delivery cadence shown beside the total (for
          example, every 4, 6 or 8 weeks, depending on the tea) until you cancel.
          We authorize recurring charges only after you confirm the renewal
          disclosure at checkout.
        </p>
        <p>
          Your first order may include a reusable tin; subsequent renewals ship
          as a 30 g refill cartridge unless your order specifies otherwise. Each
          renewal is charged to the payment method on file on your scheduled
          renewal date at the current catalog price for the recurring item, less
          any subscription discount shown at checkout. One-time promotional codes
          apply only to the initial order and do not carry over to future
          renewals unless explicitly stated.
        </p>
        <p>
          Applicable shipping and taxes are added to each renewal. Because a
          single 30 g refill is below our free-shipping threshold (
          ${shippingPolicy.freeShippingThreshold.usd} USD / $
          {shippingPolicy.freeShippingThreshold.cad} CAD), standard shipping
          applies unless the renewal meets the threshold.
        </p>
        <p>
          You can skip a delivery, pause, cancel or update your payment method
          anytime at{" "}
          <LocalizedClientLink
            href="/account/subscriptions"
            className="underline underline-offset-4"
          >
            Account &rarr; Subscriptions
          </LocalizedClientLink>{" "}
          (including via a one-time email code if you checked out as a guest),
          or by emailing{" "}
          <EmailLink
            email={supportEmail}
            className="underline underline-offset-4"
          />
          . Changes made before a renewal charge is processed apply to that
          cycle.
        </p>
        <p>
          Where subscription email notices are enabled, we send a reminder before
          your scheduled renewal charge. If the recurring price increases, we
          will notify you in advance by email before charging the new price so
          you can adjust or cancel first.
        </p>
        <p>
          If a renewal order has already been charged, email us before it ships
          for a full refund. Once shipped, renewal orders follow our{" "}
          <LocalizedClientLink
            href={policyPaths.returns}
            className="underline underline-offset-4"
          >
            Returns page
          </LocalizedClientLink>{" "}
          (unopened refills may be returned within 30 days; opened tea cannot be
          returned as food). Cancelling a single renewal order does not cancel
          future renewals unless you also cancel the subscription.
        </p>
      </ContentRow>

      <ContentRow title="Reviews you write">
        <p>
          When you submit a review, you give us a non-exclusive license to publish,
          display and share it on our site and in our marketing, and to shorten it
          for length. You confirm the review is your own honest experience and that
          it does not contain personal data about anyone else. We moderate reviews
          as described in our{" "}
          <LocalizedClientLink href={policyPaths.privacy} className="underline underline-offset-4">
            Privacy
          </LocalizedClientLink>{" "}
          policy.
        </p>
      </ContentRow>

      <ContentRow title="Before you drink it">
        <p>
          Matcha and hojicha contain caffeine. Read the label if you have
          allergies, and ask a doctor if you have a health question. Tea is a
          natural product, so color and taste vary a little between harvests.
        </p>
      </ContentRow>

      <ContentRow title="Using this site">
        <p>
          Do not use this site to commit fraud, to submit false orders or reviews,
          to harass our team or other customers, or to copy or scrape our content
          at a scale that harms the site for others.
        </p>
      </ContentRow>

      <ContentRow title="If something goes wrong">
        <p>
          Write to us first and we&apos;ll try to put it right. These terms are
          governed by the laws of California, USA. You keep every right your own
          state, province or country gives you as a consumer, including the right
          to bring a claim in your local courts. Nothing here limits those rights.
        </p>
        <p>
          Where the law allows, our responsibility for an order is limited to what
          you paid for it. This doesn&apos;t apply to injury, fraud or anything
          else we can&apos;t legally limit.
        </p>
      </ContentRow>

      <ContentRow title="Questions and changes">
        <p>
          The terms in place when you order apply to that order. When we change
          them, we post the new version here with a new effective date.
        </p>
        <p>
          Questions about these terms: write to{" "}
          <EmailLink email={supportEmail} className="underline underline-offset-4" />
          .
        </p>
      </ContentRow>
    </>
  )
}
