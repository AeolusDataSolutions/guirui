import { Metadata } from "next"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import { Eyebrow } from "@modules/common/components/label"
import CafeInquiryForm from "@modules/content/components/cafe-inquiry-form"
import PreparationClip from "@modules/content/components/preparation-clip"
import { EditorialFacts, EditorialMetaStrip, EditorialRow } from "@modules/editorial/editorial-facts"
import { EditorialSplitHeader } from "@modules/editorial/editorial-header"

export const metadata: Metadata = {
  title: `Wholesale matcha for cafés | ${brand.name}`,
  description: `Wholesale matcha for cafés and tea bars from a ${brand.farmDescriptor} inside Fanjing Mountain, a UNESCO World Heritage Site. Samples are available by request.`,
  alternates: { canonical: canonicalUrl("/cafes") },
}

export default function CafesPage() {
  return (
    <>
      <EditorialSplitHeader
        eyebrow="For cafés & tea bars"
        title="A matcha with a story to pour"
        image={photos.icedLatte}
        imageAlt="Whisked matcha being poured over iced milk in a glass"
        imageCaption="Bar service · Iced matcha latte poured over cold milk"
        imageAspect="landscape"
        intro={
          <p>
            Matcha from a {brand.farmDescriptor} inside {fanjingshan.name}, a
            UNESCO World Heritage Site. A menu line your customers will ask
            about, and a supplier you can talk to directly.
          </p>
        }
        actions={
          <div className="flex flex-wrap gap-3">
            <a href={wholesaleUrl("/apply")} className="btn-ink">
              Apply for a wholesale account
            </a>
            <a href="#inquiry" className="btn-outline">
              Request wholesale pricing
            </a>
          </div>
        }
        meta={
          <EditorialMetaStrip
            items={[
              { label: "Format", value: "1 kg bags" },
              { label: "Samples", value: "By request" },
              { label: "Direct contact", value: brand.wholesaleEmail },
            ]}
          />
        }
      />

      <EditorialRow
        label="Available formats"
        title="What you get"
        surface="paper-light"
        intro={
          <p>
            Five matcha grades and a roasted hojicha for food and drink service.
          </p>
        }
      >
        <EditorialFacts
          surface="paper"
          rows={[
            {
              label: "Origin",
              value: "One farm inside a UNESCO World Heritage Site",
            },
            {
              label: "Kitchen",
              value: "01 Mist for baking and cooking",
            },
            {
              label: "Milk drinks",
              value: "02 Dew for barista blends and 03 Grove for everyday lattes",
            },
            {
              label: "Whisked bowls",
              value: "04 Ridge for ceremonial bowls and 05 Summit for reserve service",
            },
            {
              label: "Roasted tea",
              value: "07 Ember hojicha",
            },
            {
              label: "Garden to bar",
              value:
                "A family-owned garden, shaded, hand-picked and finely milled in small batches",
            },
          ]}
        />
      </EditorialRow>

      <EditorialRow
        label="On your bar"
        title="Request wholesale samples"
        surface="paper"
      >
        <p>Tell us what you serve. We can help you choose teas to try on your menu.</p>
        <p>
          <a
            href="#inquiry"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink border-b border-mist-strong pb-1.5 transition-colors hover:text-matcha hover:border-matcha"
          >
            Request samples →
          </a>
        </p>
        <PreparationClip
          src="/video/guirui/iced-matcha-pour.mp4"
          poster={photos.icedLatte}
          label="Watch the iced matcha pour"
          caption="Whisked matcha is poured over cold milk and ice."
          width={720}
          height={540}
        />
      </EditorialRow>

      <section
        className="scroll-mt-28 border-b border-mist bg-paper-deep/55"
        id="inquiry"
      >
        <div className="content-container py-14 small:py-20 grid small:grid-cols-12 gap-10 small:gap-12 items-start">
          <div className="small:col-span-5 flex flex-col gap-3 max-w-[440px]">
            <Eyebrow>Wholesale inquiry</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
              Request wholesale pricing
            </h2>
            <p className="text-base text-ink-soft leading-relaxed">
              Tell us about your bar and the drinks on your menu. We&apos;ll
              reply with wholesale pricing and sample availability.
            </p>
            <p className="pt-2 font-mono text-xs text-ink-muted">
              Or email{" "}
              <a
                href={`mailto:${brand.wholesaleEmail}`}
                className="text-ink underline underline-offset-4 hover:text-matcha"
              >
                {brand.wholesaleEmail}
              </a>
            </p>
          </div>
          <div className="small:col-span-7 max-w-[640px] w-full">
            <CafeInquiryForm />
          </div>
        </div>
      </section>
    </>
  )
}
