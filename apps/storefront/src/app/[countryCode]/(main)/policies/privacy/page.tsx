// DRAFT: pending legal review before production. This page describes how the
// site actually handles data today. Confirm each processor, retention period
// and rights statement with counsel before launch, then remove this note.
import { Metadata } from "next"

import { brand } from "@lib/brand"
import { policyPaths, supportEmail } from "@lib/policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Privacy | ${brand.name}`,
  description: `How ${brand.name} uses the information you give us when you shop, create an account, write a review or contact us.`,
}

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Privacy"
        title="Your information, plainly"
        intro={
          <p>
            This page explains what we collect when you shop with {brand.name},
            who helps us run the site, and what you can ask us to do with your
            data. Questions? Write to{" "}
            <a href={`mailto:${supportEmail}`} className="underline underline-offset-4">
              {supportEmail}
            </a>
            .
          </p>
        }
      />

      <ContentRow label="Orders and accounts" title="What we keep">
        <p>
          When you place an order or create an account, we keep the details you
          give us: your name, email, shipping and billing address, phone number if
          you add one, and the items you buy. Our store software, Medusa, runs
          on our own servers and holds this information there.
        </p>
        <p>
          We keep order records for as long as we need them for accounting, tax
          and legal reasons.
        </p>
      </ContentRow>

      <ContentRow label="Payments" title="Handled by Stripe">
        <p>
          Card payments are processed by Stripe. We never see or store your full
          card number. Stripe receives what it needs to take the payment and
          confirm the result to us.
        </p>
      </ContentRow>

      <ContentRow label="Email" title="Order updates and marketing">
        <p>
          Order confirmations, shipping and tracking emails, and similar messages
          about your order are sent through Klaviyo, our email service. Klaviyo
          also sends marketing email, and only to people who have agreed to
          receive it.
        </p>
        <p>
          You can unsubscribe from marketing email at any time using the link in
          any message. We follow the CAN-SPAM Act in the United States and CASL in
          Canada.
        </p>
      </ContentRow>

      <ContentRow label="Delivery and security" title="Cloudflare">
        <p>
          Cloudflare delivers our pages and helps protect the site against abuse
          and attacks. Cloudflare sees the technical details of your visit, such
          as your IP address, needed to do that job.
        </p>
      </ContentRow>

      <ContentRow label="Files you send" title="Photos with a problem report">
        <p>
          If you attach photos to a problem report, we store them in Cloudflare
          R2, a file storage service. We use them only to resolve your report.
        </p>
      </ContentRow>

      <ContentRow label="Reviews" title="Reviews you write">
        <p>
          Reviews you submit show the display name you choose, the rating and
          your text. Every genuine review is published, whatever the rating. We
          remove only content with profanity or harassment, personal data,
          off-topic material, or health claims.
        </p>
        <p>
          Private feedback you send with a review is read by our team and is not
          shown on the site.
        </p>
      </ContentRow>

      <ContentRow label="Your choices" title="Asking about your data">
        <p>
          You can ask us what information we hold about you, ask us to correct
          it, or ask us to delete it. Email{" "}
          <a href={`mailto:${supportEmail}`} className="underline underline-offset-4">
            {supportEmail}
          </a>{" "}
          from the address on your account. Depending on where you live you may
          have further rights, and we will explain how they apply to you.
        </p>
        <p>
          The terms that apply to your purchase are on our{" "}
          <LocalizedClientLink href={policyPaths.terms} className="underline underline-offset-4">
            Terms page
          </LocalizedClientLink>
          .
        </p>
      </ContentRow>
    </>
  )
}
