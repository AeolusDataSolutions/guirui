import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export default function NewsletterBand() {
  return (
    <section className="border-b-rule border-ink">
      <div className="content-container py-14 small:py-20 grid small:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col gap-3">
          <Eyebrow>Letters from the mountain</Eyebrow>
          <DisplayHeading className="text-4xl small:text-5xl">
            First to know when the spring lot lands
          </DisplayHeading>
        </div>
        <NewsletterForm source="Home" cta="Join" />
      </div>
    </section>
  )
}
