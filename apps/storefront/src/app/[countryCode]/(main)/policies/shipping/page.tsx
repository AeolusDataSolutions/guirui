import { Metadata } from "next"

import { brand } from "@lib/brand"
import { policyPaths, shippingPolicy } from "@lib/policies"
import { buildAlternates, buildOpenGraph, serializeJsonLd } from "@lib/util/seo"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `US and Canada shipping | ${brand.name}`
  const description = `${shippingPolicy.processing} ${shippingPolicy.freeShippingLine} Transit times for the United States and Canada.`
  return {
    title,
    description,
    alternates: buildAlternates(policyPaths.shipping, countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: policyPaths.shipping,
      countryCode,
    }),
  }
}

export default function ShippingPolicyPage() {
  const transitSummary = shippingPolicy.transit
    .map(
      (row) =>
        `${row.region}: ${row.standard} standard, ${row.express} express`
    )
    .join(". ")

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "When does my order ship?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `${shippingPolicy.processing} ${shippingPolicy.tracking}`,
        },
      },
      {
        "@type": "Question",
        name: "Do you offer free shipping?",
        acceptedAnswer: {
          "@type": "Answer",
          text: shippingPolicy.freeShippingLine,
        },
      },
      {
        "@type": "Question",
        name: "How long does shipping take?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `${shippingPolicy.warehouse} ${transitSummary}.`,
        },
      },
      {
        "@type": "Question",
        name: "Does matcha need cold shipping?",
        acceptedAnswer: {
          "@type": "Answer",
          text: shippingPolicy.ambient,
        },
      },
      {
        "@type": "Question",
        name: "How do duties and taxes work for Canada?",
        acceptedAnswer: {
          "@type": "Answer",
          text: shippingPolicy.canadaDuties,
        },
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        // "<" is escaped by serializeJsonLd so the payload cannot close the tag.
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PageHeader
        title="Shipping"
        intro={<p>{shippingPolicy.warehouse}</p>}
      />

      <ContentRow title="Before it ships">
        <p>{shippingPolicy.processing}</p>
        <p>{shippingPolicy.tracking}</p>
      </ContentRow>

      <ContentRow title="Free shipping">
        <p>{shippingPolicy.freeShippingLine}</p>
      </ContentRow>

      <ContentRow title="How long it takes">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm text-ink">
            <caption className="sr-only">Estimated business days in transit</caption>
            <thead>
              <tr className="border-b-[1.5px] border-ink text-left">
                <th scope="col" className="label-eyebrow py-2.5 pr-4 font-normal">Region</th>
                <th scope="col" className="label-eyebrow py-2.5 pr-4 font-normal">Standard</th>
                <th scope="col" className="label-eyebrow py-2.5 font-normal">Express</th>
              </tr>
            </thead>
            <tbody>
              {shippingPolicy.transit.map((row) => (
                <tr key={row.region} className="border-b-[1.5px] border-ink/30">
                  <th scope="row" className="py-3 pr-4 font-normal text-left">{row.region}</th>
                  <td className="py-3 pr-4 font-mono">{row.standard}</td>
                  <td className="py-3 font-mono">{row.express}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ContentRow>

      <ContentRow title="Storage in transit">
        <p>{shippingPolicy.ambient}</p>
      </ContentRow>

      <ContentRow title="Duties and taxes in Canada">
        <p>{shippingPolicy.canadaDuties}</p>
      </ContentRow>
    </>
  )
}
