import { Metadata } from "next"

import { brand, fanjingshan, photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SpecTable } from "@modules/common/components/label"
import CafeInquiryForm from "@modules/content/components/cafe-inquiry-form"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Wholesale matcha for cafés | ${brand.name}`,
  description: `Wholesale matcha for cafés and tea bars from a ${brand.farmDescriptor} inside Fanjing Mountain, a UNESCO World Heritage Site. Start with the Flight sample box.`,
}

export default function CafesPage() {
  return (
    <>
      <PageHeader
        eyebrow="For cafés & tea bars"
        title="A matcha with a story to pour"
        image={photos.summitTemple}
        imageAlt="Temple halls on the summit of Fanjing Mountain with clouds rolling through the valley"
        intro={
          <p>
            Matcha from a {brand.farmDescriptor} inside {fanjingshan.name}, a
            UNESCO World Heritage Site. A menu line your customers will ask
            about, and a supplier you can talk to directly.
          </p>
        }
      />

      <ContentRow label="Why Guirui" title="What you get">
        <SpecTable
          rows={[
            { label: "Origin", value: "One farm inside a UNESCO World Heritage Site" },
            { label: "Latte grades", value: "01 Mist and 02 Dew hold colour and flavour in milk and over ice" },
            { label: "Bowl grades", value: "03 Grove to 05 Summit for straight matcha and tasting menus" },
            { label: "Evening menu", value: "06 Ember, a roasted, naturally lower-caffeine hojicha" },
            { label: "Traceability", value: "Lot codes and lab reports for every delivery" },
            { label: "Formats", value: "100g pouches by the case; ask us about larger bags" },
          ]}
        />
      </ContentRow>

      <ContentRow label="Step 1" title="Taste every grade on your bar">
        <p>
          Order the Fanjingshan Flight: all six grades in 20g pouches, enough to
          dial in a latte recipe for each. When you place your first wholesale
          order, we credit the Flight back in full.
        </p>
        <LocalizedClientLink href="/products/fanjingshan-flight" className="btn-outline self-start">
          Order the Flight
        </LocalizedClientLink>
      </ContentRow>

      <section className="border-b-rule border-ink" id="inquiry">
        <div className="content-container py-10 small:py-14 grid small:grid-cols-[1fr_2fr] gap-6">
          <div className="flex flex-col gap-2">
            <p className="label-eyebrow">Step 2</p>
            <h2 className="display text-4xl">Request wholesale pricing</h2>
            <p className="text-sm text-ink-muted mt-2">
              Or email {brand.wholesaleEmail}
            </p>
          </div>
          <CafeInquiryForm />
        </div>
      </section>
    </>
  )
}
