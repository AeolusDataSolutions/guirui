import { Metadata } from "next"

import { brand } from "@lib/brand"
import { shippingPolicy } from "@lib/policies"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Shipping | ${brand.name}`,
  description: `${shippingPolicy.processing} ${shippingPolicy.freeShippingLine} Transit times for the United States and Canada.`,
}

export default function ShippingPolicyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Shipping"
        title="How your order travels"
        intro={<p>{shippingPolicy.warehouse}</p>}
      />

      <ContentRow label="Processing" title="Before it ships">
        <p>{shippingPolicy.processing}</p>
        <p>{shippingPolicy.tracking}</p>
      </ContentRow>

      <ContentRow label="Free shipping" title="The threshold">
        <p>{shippingPolicy.freeShippingLine}</p>
      </ContentRow>

      <ContentRow label="Transit" title="How long it takes">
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

      <ContentRow label="Storage in transit" title="Room temperature">
        <p>{shippingPolicy.ambient}</p>
      </ContentRow>

      <ContentRow label="Canada" title="Duties and taxes">
        <p>{shippingPolicy.canadaDuties}</p>
      </ContentRow>
    </>
  )
}
