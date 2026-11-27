import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow, SpecTable } from "@modules/common/components/label"
import CafeInquiryForm from "@modules/content/components/cafe-inquiry-form"
import { ContentRow } from "@modules/content/components/page-header"
import PreparationClip from "@modules/content/components/preparation-clip"

export const metadata: Metadata = {
  title: `Wholesale matcha for cafés | ${brand.name}`,
  description: `Wholesale matcha for cafés and tea bars from a ${brand.farmDescriptor} inside Fanjing Mountain, a UNESCO World Heritage Site. Start with the Flight sample box.`,
  alternates: { canonical: canonicalUrl("/cafes") },
}

export default function CafesPage() {
  return (
    <>
      <header className="grid border-b-rule border-ink small:grid-cols-2">
        <div className="flex flex-col justify-center gap-4 p-6 xsmall:p-10 small:p-16">
          <Eyebrow>For cafés &amp; tea bars</Eyebrow>
          <DisplayHeading as="h1" className="text-5xl small:text-7xl">
            A matcha with a story to pour
          </DisplayHeading>
          <p className="max-w-lg text-ink-soft">
            Matcha from a {brand.farmDescriptor} inside {fanjingshan.name}, a
            UNESCO World Heritage Site. A menu line your customers will ask
            about, and a supplier you can talk to directly.
          </p>
          <div className="flex flex-wrap gap-3">
            <LocalizedClientLink href="/products/fanjingshan-flight" className="btn-ink">
              Order the Flight
            </LocalizedClientLink>
            <a href={wholesaleUrl("/apply")} className="btn-outline">
              Apply for a wholesale account
            </a>
            <a href="#inquiry" className="btn-outline">
              Request wholesale pricing
            </a>
          </div>
        </div>
        <div className="relative aspect-[16/9] border-t-rule border-ink small:aspect-auto small:min-h-[28rem] small:border-l-rule small:border-t-0">
          <Image
            src={photos.icedLatte}
            alt="Whisked matcha being poured over iced milk in a glass"
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-center"
          />
        </div>
      </header>

      <ContentRow label="Why Guirui" title="What you get">
        <SpecTable
          rows={[
            { label: "Origin", value: "One farm inside a UNESCO World Heritage Site" },
            { label: "Latte grades", value: "01 Mist and 02 Dew hold colour and flavour in milk and over ice" },
            { label: "Bowl grades", value: "03 Grove to 05 Summit for straight matcha and tasting menus" },
            { label: "Evening menu", value: "06 Ember, a roasted, naturally lower-caffeine hojicha" },
            { label: "Garden to tin", value: "A family-owned garden, shaded, hand-picked and finely milled in small batches" },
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
        <PreparationClip
          src="/video/guirui/iced-matcha-pour.mp4"
          poster={photos.icedLatte}
          label="Watch the iced matcha pour"
          caption="Whisked matcha is poured over cold milk and ice."
          width={720}
          height={540}
        />
      </ContentRow>

      <section className="scroll-mt-32 border-b-rule border-ink" id="inquiry">
        <div className="content-container py-10 small:py-14 grid small:grid-cols-[1fr_2fr] gap-6">
          <div className="flex flex-col gap-2">
            <p className="label-eyebrow">Step 2</p>
            <h2 className="display text-4xl">Talk to us first</h2>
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
