import { brand } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"

/** Lot transparency and the café pathway, side by side. */
export default function ProofAndCafes() {
  return (
    <section className="border-b-rule border-ink grid small:grid-cols-2 gap-[1.5px] bg-ink">
      <div className="bg-paper p-8 small:p-12 flex flex-col gap-5">
        <Eyebrow>Proof, not adjectives</Eyebrow>
        <DisplayHeading className="text-4xl small:text-5xl">
          Every lot, traced and tested
        </DisplayHeading>
        <p className="text-ink-soft leading-relaxed">
          Each harvest lot carries its harvest date and grade, and goes to an
          independent lab for pesticide and heavy-metal testing before it ships.
          We publish the reports so you can read them yourself.
        </p>
        <LocalizedClientLink href="/quality" className="btn-outline self-start">
          See quality & lab reports
        </LocalizedClientLink>
      </div>
      <div className="bg-matcha-pale p-8 small:p-12 flex flex-col gap-5">
        <Eyebrow>For cafés & tea bars</Eyebrow>
        <DisplayHeading className="text-4xl small:text-5xl">
          Pour a matcha nobody else has
        </DisplayHeading>
        <p className="text-ink-soft leading-relaxed">
          A {brand.farmDescriptor} with a story your customers can taste. Start
          with the Flight to test every grade on your bar; we credit it back on
          your first wholesale order.
        </p>
        <LocalizedClientLink href="/cafes" className="btn-ink self-start">
          Wholesale for cafés
        </LocalizedClientLink>
      </div>
    </section>
  )
}
