import { Metadata } from "next"

import { brand } from "@lib/brand"
import { policyPaths, returnsPolicy } from "@lib/policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `${returnsPolicy.name} | ${brand.name}`,
  description: returnsPolicy.summary,
}

export default function ReturnsPolicyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Help"
        title={returnsPolicy.name}
        intro={<p>{returnsPolicy.summary}</p>}
      />

      <section className="border-b border-mist" aria-label="Return rules">
        <dl className="content-container divide-y divide-mist">
          {returnsPolicy.cases.map(({ key, title, remedy, action, window }) => (
            <div
              key={key}
              className="grid gap-2 py-8 small:grid-cols-[1fr_2fr] small:gap-16"
            >
              <dt className="font-serif text-storefront-card-lg text-ink">{title}</dt>
              <dd className="flex max-w-prose flex-col gap-2 text-ink-soft">
                <p>{remedy}</p>
                <p className="text-storefront-small text-ink-muted">
                  {[window, action].filter(Boolean).join(" ")}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <ContentRow label="Refunds" title="Timing and Canada">
        <p>{returnsPolicy.refundTiming}</p>
        <p>{returnsPolicy.canada}</p>
      </ContentRow>

      <ContentRow label="Get started" title="Start a return">
        <p>
          Sign in and open your order. If you checked out as a guest, use the link
          in your order or shipping email. Stuck?{" "}
          <LocalizedClientLink href={policyPaths.contact} className="underline underline-offset-4">
            Contact us
          </LocalizedClientLink>
          .
        </p>
      </ContentRow>
    </>
  )
}
