import { Metadata } from "next"

import { brand, fanjingshan } from "@lib/brand"
import { buildAlternates } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import {
  policyPaths,
  supportEmail,
  supportPromise,
} from "@lib/policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  return {
    title: `Contact | ${brand.name}`,
    description: `Write to ${brand.name} about your order, brewing, or wholesale for your café.`,
    alternates: buildAlternates("/contact", countryCode),
  }
}

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Write to us"
        intro={<p>Questions about an order, brewing or wholesale? Start here.</p>}
      />

      <ContentRow title="Email us">
        <p>
          <a
            href={`mailto:${supportEmail}`}
            className="font-mono text-ink underline underline-offset-4"
          >
            {supportEmail}
          </a>
        </p>
        <p>
          {supportPromise.responseTime} {supportPromise.hours} Include your order
          number if you have one.
        </p>
      </ContentRow>

      <ContentRow title="Problem with an order?">
        <p>
          Sign in and open the order from{" "}
          <LocalizedClientLink href="/account/orders" className="underline underline-offset-4">
            your orders
          </LocalizedClientLink>{" "}
          to report a problem or start a return. Guests can use the link in their
          order or shipping email instead, so you do not need an account.
        </p>
      </ContentRow>

      <ContentRow title="Wholesale for cafés">
        <p>
          Running a café or a tea bar and want to stock {fanjingshan.name} matcha?
          Write to{" "}
          <a
            href={`mailto:${brand.wholesaleEmail}`}
            className="font-mono text-ink underline underline-offset-4"
          >
            {brand.wholesaleEmail}
          </a>{" "}
          or{" "}
          <a href={wholesaleUrl("/apply")} className="underline underline-offset-4">
            apply for a wholesale account
          </a>
          .
        </p>
      </ContentRow>

      <ContentRow title="Pop-ups, sampling and collaborations">
        <p>
          Want to host a tasting, share samples or make something together?{" "}
          <LocalizedClientLink href="/partners" className="underline underline-offset-4">
            Tell us about your idea
          </LocalizedClientLink>
          .
        </p>
      </ContentRow>

      <ContentRow title="Answers you may already have">
        <p>
          Our{" "}
          <LocalizedClientLink href={policyPaths.faq} className="underline underline-offset-4">
            frequently asked questions
          </LocalizedClientLink>{" "}
          cover shipping, storage and reset passwords. Our{" "}
          <LocalizedClientLink href={policyPaths.returns} className="underline underline-offset-4">
            returns policy
          </LocalizedClientLink>{" "}
          explains what happens when something goes wrong.
        </p>
      </ContentRow>
    </>
  )
}
