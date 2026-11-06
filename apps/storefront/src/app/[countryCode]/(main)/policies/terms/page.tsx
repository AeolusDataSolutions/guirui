// DRAFT: pending legal review before production. Governing law, dispute
// resolution and the company address are intentionally left out until counsel
// confirms them. Do not publish these terms as final until that review is done.
import { Metadata } from "next"

import { brand } from "@lib/brand"
import { policyPaths, returnsPolicy, shippingPolicy, supportEmail } from "@lib/policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Terms | ${brand.name}`,
  description: `The terms for ordering from ${brand.name}, including prices, shipping, our returns promise and how we handle reviews.`,
}

export default function TermsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Terms"
        title="Terms of sale"
        intro={
          <p>
            These terms apply when you place an order with {brand.name} or use this
            website. By placing an order you agree to them.
          </p>
        }
      />

      <ContentRow label="Ordering" title="Placing an order">
        <p>
          An order is accepted when we confirm payment and send your order
          confirmation. Until then, your cart is only a request. We can decline
          or cancel an order if we find a pricing or stock error, and we will refund
          any payment taken for it.
        </p>
      </ContentRow>

      <ContentRow label="Prices and taxes" title="What you pay">
        <p>
          Prices are shown in US dollars or Canadian dollars at checkout. Sales tax
          and any duties or taxes are shown at checkout where we can calculate them.
        </p>
      </ContentRow>

      <ContentRow label="Shipping and risk" title="Delivery">
        <p>{shippingPolicy.processing}</p>
        <p>{shippingPolicy.freeShippingLine}</p>
        <p>
          Your order is at your risk until it is delivered to the address you gave
          us. Tell us promptly if a parcel is damaged or missing so we can make it right.
        </p>
      </ContentRow>

      <ContentRow label="Returns" title="The Guirui Promise">
        <p>
          Our returns and refunds are set out in{" "}
          <LocalizedClientLink href={policyPaths.returns} className="underline underline-offset-4">
            {returnsPolicy.name}
          </LocalizedClientLink>
          . That page is part of these terms.
        </p>
      </ContentRow>

      <ContentRow label="Reviews" title="What you give us">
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

      <ContentRow label="Acceptable use" title="Using this site">
        <p>
          Do not use this site to commit fraud, to submit false orders or reviews,
          to harass our team or other customers, or to copy or scrape our content
          at a scale that harms the site for others.
        </p>
      </ContentRow>

      <ContentRow label="Contact" title="Governing terms">
        <p>
          Questions about these terms: write to{" "}
          <a href={`mailto:${supportEmail}`} className="underline underline-offset-4">
            {supportEmail}
          </a>
          . Governing law and how disputes are resolved are being confirmed and will
          be added here.
        </p>
      </ContentRow>
    </>
  )
}
