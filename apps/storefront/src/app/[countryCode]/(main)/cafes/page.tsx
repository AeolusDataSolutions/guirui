import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import CafeInquiryForm from "@modules/content/components/cafe-inquiry-form"
import PreparationClip from "@modules/content/components/preparation-clip"
import { EditorialFacts, EditorialMetaStrip, EditorialRow } from "@modules/editorial/editorial-facts"
import { EditorialSplitHeader } from "@modules/editorial/editorial-header"

export const metadata: Metadata = {
  title: `Wholesale matcha for cafés | ${brand.name}`,
  description: `Wholesale matcha for cafés and tea bars from a ${brand.farmDescriptor} inside Fanjing Mountain, a UNESCO World Heritage Site. Start with the Flight sample box.`,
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
              { label: "Formats", value: "100g pouches · cases" },
              { label: "Trial box", value: "6 × 20g Flight" },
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
            Every grade on the Fanjing Mountain ladder is packed for bar service
            or tasting menus, with direct support from our team in San
            Francisco.
          </p>
        }
        aside={
          <figure className="max-w-[340px] flex flex-col gap-3">
            <div className="relative aspect-square overflow-hidden border border-mist bg-paper">
              <Image
                src="/images/editorial/flight.webp"
                alt="The Fanjingshan Flight box containing six 20g pouches of matcha and hojicha"
                fill
                loading="lazy"
                sizes="(min-width: 1024px) 340px, 90vw"
                className="object-cover object-center"
              />
            </div>
            <figcaption className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              The Fanjingshan Flight · Six 20g pouches for bar calibration
            </figcaption>
          </figure>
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
              label: "Latte grades",
              value:
                "01 Mist and 02 Dew hold colour and flavour in milk and over ice",
            },
            {
              label: "Bowl grades",
              value:
                "03 Grove to 05 Summit for straight matcha and tasting menus",
            },
            {
              label: "Evening menu",
              value: "06 Ember, a roasted, naturally lower-caffeine hojicha",
            },
            {
              label: "Garden to tin",
              value:
                "A family-owned garden, shaded, hand-picked and finely milled in small batches",
            },
            {
              label: "Formats",
              value: "100g pouches by the case; ask us about larger bags",
            },
            {
              label: "Sample box",
              value: (
                <span>
                  The Fanjingshan Flight (6 × 20g pouches) — full price credited
                  back on your first wholesale order.{" "}
                  <LocalizedClientLink
                    href="/products/fanjingshan-flight"
                    className="font-mono text-xs uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-matcha"
                  >
                    View Flight →
                  </LocalizedClientLink>
                </span>
              ),
            },
          ]}
        />
      </EditorialRow>

      <EditorialRow
        label="On your bar"
        title="Taste every grade before you order"
        surface="paper"
      >
        <p>
          Start with the Fanjingshan Flight: all six grades in 20g pouches,
          enough to dial in a latte or usucha recipe for each step on the
          mountain. When you place your first wholesale order, we credit the
          Flight back in full.
        </p>
        <p>
          <LocalizedClientLink
            href="/products/fanjingshan-flight"
            className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink border-b border-mist-strong pb-1.5 transition-colors hover:text-matcha hover:border-matcha"
          >
            <span>Explore the Fanjingshan Flight</span>
            <span
              aria-hidden
              className="transition-transform duration-300 group-hover:translate-x-1"
            >
              →
            </span>
          </LocalizedClientLink>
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
              reply with wholesale pricing, case formats and Flight details.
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
