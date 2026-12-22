// Drafted against CalOPPA (Cal. Bus. & Prof. Code 22575), PIPEDA, Quebec Law 25
// and CASL, and describes how the site handles data today. No lawyer has reviewed
// it. Update it whenever a processor, cookie or tracker changes.
import { Metadata } from "next"

import { brand } from "@lib/brand"
import { policiesUpdated, policyPaths, sellerLine, supportEmail } from "@lib/policies"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import { EmailLink } from "@modules/common/components/email-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Customer privacy policy | ${brand.name}`
  const description = `How ${brand.name} uses the information you give us when you shop, create an account, write a review or contact us.`
  return {
    title,
    description,
    alternates: buildAlternates(policyPaths.privacy, countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: policyPaths.privacy,
      countryCode,
    }),
  }
}

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHeader
        title="Privacy policy"
        intro={
          <>
            <p>
              This page explains what we collect when you shop with {brand.name},
              who helps us run the site, and what you can ask us to do with your
              data. Questions? Write to{" "}
              <EmailLink email={supportEmail} className="underline underline-offset-4" />
              .
            </p>
            <p className="mt-3 text-storefront-small text-ink-muted">
              Effective {policiesUpdated}.
            </p>
          </>
        }
      />

      <ContentRow title="Who we are">
        <p>
          {brand.name} is sold by {sellerLine}. It decides how and why your
          information is used. Its owner is the person in charge of protecting
          personal information, and you can reach them at{" "}
          <EmailLink email={supportEmail} className="underline underline-offset-4" />
          .
        </p>
        <p>This page covers our retail shop and our wholesale site.</p>
      </ContentRow>

      <ContentRow title="What we keep">
        <p>
          When you place an order or create an account, we keep the details you
          give us: your name, email, shipping and billing address, phone number if
          you add one, and the items you buy. Our store software, Medusa, runs
          on our own servers and holds this information there.
        </p>
        <p>
          If you apply for a wholesale account, we also keep your business details
          and any resale certificate you upload.
        </p>
        <p>
          We keep order records for as long as we need them for accounting, tax
          and legal reasons, and account details until you ask us to close your
          account. Information we no longer need is deleted or made anonymous.
        </p>
      </ContentRow>

      <ContentRow title="Payments">
        <p>
          Card payments are processed by Stripe. We never see or store your full
          card number. Stripe receives what it needs to take the payment, prevent
          fraud and, where we use it to work out sales tax, calculate the tax.
        </p>
      </ContentRow>

      <ContentRow title="Email updates and marketing">
        <p>
          We use our own mail server for order and account updates. If you confirm
          a newsletter subscription, we use your email address to send the
          newsletter and maintain your subscription preferences.
        </p>
        <p>
          You can unsubscribe from marketing email at any time using the link in
          any message. We follow the CAN-SPAM Act in the United States and CASL in
          Canada.
        </p>
      </ContentRow>

      <ContentRow title="Delivery and security">
        <p>
          Cloudflare delivers our pages and helps protect the site against abuse
          and attacks. Cloudflare sees the technical details of your visit, such
          as your IP address, needed to do that job. We also use Cloudflare Web
          Analytics to count visits and measure page speed. It does not use
          cookies or follow you across other sites.
        </p>
        <p>
          We also use PostHog (US Cloud, routed through our own domain) in
          cookieless mode to count visits to public sections and actions such
          as adding a product to a cart or starting a wholesale application.
          We use a random identifier that resets when you reload the page.
          We don&apos;t record sessions or send form entries or private links
          through this browser analytics service.
        </p>
      </ContentRow>

      <ContentRow title="Cookies">
        <p>
          We use cookies to remember your cart, your country if you choose one,
          keep you signed in and load the right prices and products. We use the
          country your connection comes from to suggest US or Canadian prices, and
          we don&apos;t store it. We also keep a session-only cookie noting how
          you arrived on the site during your visit (such as a campaign link or
          referring site) so we can attach that source to an order or inquiry if
          you place one. If you hide the free shipping message, your browser
          remembers that until you close the tab. During payment, Stripe sets
          its own cookies to prevent fraud.
        </p>
        <p>
          We don&apos;t use advertising cookies or cross-site marketing trackers
          on our sites. If that changes, we&apos;ll update this page and ask
          first where the law requires it.
        </p>
      </ContentRow>

      <ContentRow title="How we respond to Do Not Track signals">
        <p>
          We don&apos;t track you across other websites over time, and we
          don&apos;t let other companies do that through our sites. When your
          browser signals Do Not Track or Global Privacy Control, we turn off
          PostHog browser analytics. You can still shop and apply for a
          wholesale account.
        </p>
        <p>
          We don&apos;t sell your personal information, or share it for
          advertising based on your activity on other sites.
        </p>
      </ContentRow>

      <ContentRow title="Who receives your information">
        <p>
          We share information only with companies that help us run the shop: the
          payment, email, hosting and security, file storage and shipping
          services described here. Customs and tax authorities receive what the
          law requires. We may also disclose information when the law requires
          it, or to protect against fraud.
        </p>
        <p>
          Some of these companies store information in the United States or other
          countries, so it may be handled outside your province or country and be
          subject to the laws there.
        </p>
      </ContentRow>

      <ContentRow title="Photos with a problem report">
        <p>
          If you attach photos to a problem report, we store them in Cloudflare
          R2, a file storage service. We use them only to resolve your report.
        </p>
      </ContentRow>

      <ContentRow title="Reviews you write">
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

      <ContentRow title="Asking about your data">
        <p>
          You can ask us what information we hold about you, ask for a copy, ask
          us to correct it or delete it, or withdraw a consent you gave us. Email{" "}
          <EmailLink email={supportEmail} className="underline underline-offset-4" />{" "}
          from the address on your account. We reply within 30 days. Some records,
          such as tax records, we have to keep. Depending on where you live you may
          have further rights, and we will explain how they apply to you.
        </p>
        <p>
          In Canada you can also complain to the Office of the Privacy
          Commissioner of Canada or, in Quebec, to the Commission d&apos;accès à
          l&apos;information.
        </p>
        <p>
          The terms that apply to your purchase are on our{" "}
          <LocalizedClientLink href={policyPaths.terms} className="underline underline-offset-4">
            Terms page
          </LocalizedClientLink>
          .
        </p>
      </ContentRow>

      <ContentRow title="Children and policy changes">
        <p>
          Our shop is for adults. We don&apos;t knowingly collect information from
          children under 13.
        </p>
        <p>
          When we change this page, we post the new version here with a new
          effective date. If a change matters to how we use information you have
          already given us, we email you first.
        </p>
      </ContentRow>
    </>
  )
}
