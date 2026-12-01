import { Metadata } from "next"

import { brand } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import { Eyebrow } from "@modules/common/components/label"
import CafeInquiryForm from "@modules/content/components/cafe-inquiry-form"

export const metadata: Metadata = {
  title: `Request wholesale samples | ${brand.name}`,
  description:
    "Ask for matcha and hojicha samples and wholesale pricing for your café or tea bar.",
  alternates: { canonical: canonicalUrl("/cafes/samples") },
}

/** The sample form. /cafes itself redirects to the wholesale site (next.config.js). */
export default function CafeSamplesPage() {
  return (
    <section className="border-b border-mist bg-paper">
      <div className="content-container grid items-start gap-10 py-12 small:grid-cols-12 small:gap-12 small:py-16">
        <div className="flex max-w-[440px] flex-col gap-3 small:col-span-5">
          <Eyebrow>For cafés &amp; tea bars</Eyebrow>
          <h1 className="editorial-heading">Request wholesale samples</h1>
          <p className="text-base leading-relaxed text-ink-soft">
            Tell us about your bar and the drinks on your menu. We&apos;ll reply
            with wholesale pricing and sample availability.
          </p>
          <p className="text-storefront-small">
            <a
              href={wholesaleUrl("/store")}
              className="underline underline-offset-4 hover:text-matcha"
            >
              See the wholesale catalog
            </a>
          </p>
          <p className="label-eyebrow pt-2">
            Or email{" "}
            <a
              href={`mailto:${brand.wholesaleEmail}`}
              className="text-ink underline underline-offset-4 hover:text-matcha"
            >
              {brand.wholesaleEmail}
            </a>
          </p>
        </div>
        <div className="w-full max-w-[640px] small:col-span-7">
          <CafeInquiryForm />
        </div>
      </div>
    </section>
  )
}
