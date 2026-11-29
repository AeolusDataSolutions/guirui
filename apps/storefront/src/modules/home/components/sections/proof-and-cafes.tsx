import Image from "next/image"

import { brand, photos } from "@lib/brand"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Garden craft and the café wholesale pathway, side by side. */
export default function ProofAndCafes() {
  return (
    <section className="border-t border-mist bg-paper">
      <div className="content-container py-16 small:py-24 grid small:grid-cols-2 gap-8 small:gap-10">
        <div className="bg-paper-light border border-mist p-8 small:p-12 flex flex-col gap-5">
          <Eyebrow>Our garden</Eyebrow>
          <h2 className="editorial-heading text-3xl small:text-4xl">
            A family tea garden on a heritage mountain
          </h2>
          <p className="text-sm small:text-base text-ink-soft leading-relaxed">
            Our tea grows in a family-owned garden inside the Fanjing Mountain
            World Heritage Site. The leaves are shaded before the spring harvest,
            picked by hand and finely milled in small batches.
          </p>
          <LocalizedClientLink
            href="/quality"
            className="btn-outline self-start"
          >
            See how it&apos;s made
          </LocalizedClientLink>
          <Image
            src={photos.harvestLeaves}
            alt="Hands holding freshly picked tea leaves in the Guirui garden"
            width={1260}
            height={840}
            sizes="(min-width: 1024px) 32vw, 85vw"
            className="mt-2 h-auto w-full max-w-lg border border-mist"
          />
        </div>

        <div className="bg-matcha-pale/60 border border-mist p-8 small:p-12 flex flex-col justify-center gap-5">
          <Eyebrow>For cafés &amp; tea bars</Eyebrow>
          <h2 className="editorial-heading text-3xl small:text-4xl">
            Pour a matcha nobody else has
          </h2>
          <p className="text-sm small:text-base text-ink-soft leading-relaxed">
            A {brand.farmDescriptor} with a story your customers can taste.
            Start with the Flight to test every grade on your bar; we credit it
            back on your first wholesale order.
          </p>
          <LocalizedClientLink
            href="/cafes"
            className="btn-matcha self-start"
          >
            Wholesale for cafés
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
