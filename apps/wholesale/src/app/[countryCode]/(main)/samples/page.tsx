import { getSiteOrigin, STORE_NAME } from "@/lib/util/site"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import CafeInquiryForm from "@/modules/samples/components/cafe-inquiry-form"
import { Metadata } from "next"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const [{ countryCode }, origin] = await Promise.all([params, getSiteOrigin()])
  return {
    title: `Request wholesale samples | ${STORE_NAME}`,
    description:
      "Ask for matcha and hojicha samples and wholesale pricing for your café or tea bar.",
    alternates: { canonical: `${origin}/${countryCode}/samples` },
  }
}

export default function SamplesPage() {
  return (
    <section className="border-b border-mist bg-paper">
      <div className="content-container grid items-start gap-10 py-12 small:grid-cols-12 small:gap-12 small:py-16">
        <div className="flex max-w-[440px] flex-col gap-3 small:col-span-5">
          <p className="label-eyebrow">For cafés &amp; tea bars</p>
          <h1 className="editorial-heading">Request wholesale samples</h1>
          <p className="text-base leading-relaxed text-ink-soft">
            Tell us about your bar and the drinks on your menu. We&apos;ll reply
            with wholesale pricing and sample availability.
          </p>
          <p className="text-storefront-small">
            <LocalizedClientLink
              href="/store"
              className="underline underline-offset-4 hover:text-matcha"
            >
              See the wholesale catalog
            </LocalizedClientLink>
          </p>
          <p className="label-eyebrow pt-2">
            Or email{" "}
            <a
              href="mailto:hello@guiruimatcha.com"
              className="text-ink underline underline-offset-4 hover:text-matcha"
            >
              hello@guiruimatcha.com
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
