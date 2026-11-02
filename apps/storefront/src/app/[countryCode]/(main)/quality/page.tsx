import { Metadata } from "next"

import { brand } from "@lib/brand"
import { SpecTable } from "@modules/common/components/label"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Quality & lab reports | ${brand.name}`,
  description:
    "How Guirui matcha is grown, milled and tested, with third-party lab reports published for every harvest lot.",
}

/**
 * Lab reports per lot. Add an entry when a report arrives; the product page
 * links to the same PDF through the product's coa_url metadata.
 */
const LAB_REPORTS: { lot: string; grade: string; harvest: string; url: string }[] = []

export default function QualityPage() {
  return (
    <>
      <PageHeader
        eyebrow="Quality"
        title="Proof, not adjectives"
        intro={
          <p>
            Every harvest lot is traced from the field to the tin and tested by
            an independent laboratory before it ships. We publish the reports
            here so you can read them yourself.
          </p>
        }
      />

      <ContentRow label="From leaf to tin" title="How it is made">
        <SpecTable
          rows={[
            { label: "Grown", value: "Inside the Fanjing Mountain UNESCO World Heritage Site" },
            { label: "Farm", value: brand.farmingShort },
            { label: "Shaded", value: "Before the spring harvest, to deepen colour and umami" },
            { label: "Picked", value: "By hand, youngest leaves for the higher grades" },
            { label: "Milled", value: "Slowly stone-milled into fine powder" },
            { label: "Packed", value: "Sealed 30g tins and 100g pouches" },
          ]}
        />
      </ContentRow>

      <ContentRow label="Lab reports" title="Every lot, tested">
        <p>
          Each lot is tested for pesticide residues and heavy metals by an
          independent laboratory. Reports are listed by lot code, which is
          printed on every tin and pouch.
        </p>
        {LAB_REPORTS.length ? (
          <ul className="label-box divide-y-[1.5px] divide-ink font-mono text-sm">
            {LAB_REPORTS.map((r) => (
              <li key={r.lot} className="grid grid-cols-3 gap-2 px-3 py-2.5">
                <span>{r.lot}</span>
                <span>{r.grade} · {r.harvest}</span>
                <a href={r.url} className="underline underline-offset-4 justify-self-end" target="_blank" rel="noreferrer">
                  PDF
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="label-box px-4 py-3 font-mono text-sm" data-testid="lab-reports-pending">
            Reports for the current lots are being prepared and will appear
            here. Need one now? Email {brand.email} with your lot code.
          </p>
        )}
      </ContentRow>
    </>
  )
}
