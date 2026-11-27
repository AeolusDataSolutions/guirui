import Image from "next/image"

import { brand, photos } from "@lib/brand"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"

/** Lot transparency and the café pathway, side by side. */
export default function ProofAndCafes() {
  return (
    <section className="border-b-rule border-ink grid small:grid-cols-2 gap-[1.5px] bg-ink">
      <div className="bg-paper p-8 small:p-12 flex flex-col gap-5">
        <Eyebrow>Our garden</Eyebrow>
        <DisplayHeading className="text-4xl small:text-5xl">
          A family tea garden on a heritage mountain
        </DisplayHeading>
        <p className="text-ink-soft leading-relaxed">
          Our tea grows in a family-owned garden inside the Fanjing Mountain
          World Heritage Site. The leaves are shaded before the spring harvest,
          picked by hand and finely milled in small batches.
        </p>
        <LocalizedClientLink href="/quality" className="btn-outline self-start">
          See how it&apos;s made
        </LocalizedClientLink>
        <Image
          src={photos.harvestLeaves}
          alt="Hands holding freshly picked tea leaves in the Guirui garden"
          width={1260}
          height={840}
          sizes="(min-width: 1024px) 32vw, 85vw"
          className="h-auto w-full max-w-lg border-rule border-ink"
        />
      </div>
      <div className="bg-matcha-pale p-8 small:p-12 flex flex-col gap-5 small:justify-center">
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
