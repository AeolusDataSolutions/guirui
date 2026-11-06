import { Metadata } from "next"

import { brand } from "@lib/brand"
import { policyPaths, returnsPolicy, type ReturnCase } from "@lib/policies"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Returns: ${returnsPolicy.name} | ${brand.name}`,
  description: returnsPolicy.summary,
}

export default function ReturnsPolicyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Returns"
        title={returnsPolicy.name}
        intro={<p>{returnsPolicy.intro}</p>}
      />

      <ContentRow label="By case" title="What happens when">
        <div className="flex flex-col">
          {returnsPolicy.cases.map((item) => (
            <ReturnCaseRow key={item.key} item={item} />
          ))}
        </div>
      </ContentRow>

      <ContentRow label="Refunds" title="When your money comes back">
        <p>{returnsPolicy.refundTiming}</p>
      </ContentRow>

      <ContentRow label="Canada" title="Orders to Canada">
        <p>{returnsPolicy.canada}</p>
      </ContentRow>

      <ContentRow label="Not the right grade?" title="Tell us first">
        <p>{returnsPolicy.lowRating}</p>
      </ContentRow>

      <ContentRow label="How to start" title="Start a return or report">
        <p>
          Sign in and open the order from your order history. Guests can use
          the link in their order or shipping email instead.
        </p>
        <p>
          Still stuck? <LocalizedClientLink href={policyPaths.contact} className="underline underline-offset-4">Contact us</LocalizedClientLink>{" "}
          and we&apos;ll help you find the right option.
        </p>
      </ContentRow>
    </>
  )
}

function ReturnCaseRow({ item }: { item: ReturnCase }) {
  return (
    <article className="border-b-rule border-ink py-6 flex flex-col gap-3">
      <h3 className="display text-2xl text-ink">{item.title}</h3>
      <dl className="label-box divide-y-[1.5px] divide-ink text-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <dt className="label-eyebrow px-3 py-2.5 border-r-[1.5px] border-ink">What we do</dt>
          <dd className="px-3 py-2.5 text-ink">{item.remedy}</dd>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <dt className="label-eyebrow px-3 py-2.5 border-r-[1.5px] border-ink">What you do</dt>
          <dd className="px-3 py-2.5 text-ink">{item.action}</dd>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <dt className="label-eyebrow px-3 py-2.5 border-r-[1.5px] border-ink">Window</dt>
          <dd className="px-3 py-2.5 text-ink">{item.window}</dd>
        </div>
      </dl>
    </article>
  )
}
