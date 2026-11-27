import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { EditorialFacts, EditorialRow } from "@modules/editorial/editorial-facts"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"

export const metadata: Metadata = {
  title: `Our family tea garden & how it's made | ${brand.name}`,
  description: `Guirui matcha comes from a family-owned tea garden inside the ${fanjingshan.name} UNESCO World Heritage Site, shaded, hand-picked and slowly stone-milled in small batches.`,
  alternates: { canonical: canonicalUrl("/quality") },
}

export default function QualityPage() {
  return (
    <>
      <EditorialTitleHeader
        eyebrow="Our garden"
        title="A family tea garden"
        image={photos.teaGarden}
        imageAlt="Terraced rows of tea bushes among forest and farm buildings on the slopes of Fanjing Mountain"
        imageCaption={`Terraced rows inside ${fanjingshan.name}, ${fanjingshan.province}`}
        intro={
          <p>
            Guirui matcha starts in a family-owned tea garden inside the{" "}
            {fanjingshan.name} UNESCO World Heritage Site. The same family
            tends the bushes and makes the matcha, so what reaches your bowl is
            the work of one garden, picked and milled in small batches.
          </p>
        }
      />

      <EditorialRow
        label="Where it grows"
        title="Inside a protected mountain"
        surface="paper"
      >
        <p>
          The garden sits on {fanjingshan.name} in {fanjingshan.province}, a
          UNESCO Biosphere Reserve since {fanjingshan.biosphereYear} and a
          World Heritage Site since {fanjingshan.heritageYear}. The mountain is
          wrapped in mist and forest for much of the year.
        </p>
        <p>
          Because the site is protected, the garden cannot simply be expanded.
          The size of each harvest is set by the mountain, which is why we make
          matcha in small batches.
        </p>
        <div className="pt-2">
          <LocalizedClientLink href="/origin" className="btn-outline">
            More about the mountain
          </LocalizedClientLink>
        </div>
      </EditorialRow>

      <EditorialRow
        label="From leaf to tin"
        title="How the matcha is made"
        surface="paper-light"
        intro={
          <p>
            Every step is done with care, and at a pace that suits the leaf.
          </p>
        }
        aside={
          <figure className="max-w-[320px]">
            <div className="relative aspect-[4/5] overflow-hidden border border-mist bg-paper-deep">
              <Image
                src={photos.sifting}
                alt="Fine green matcha powder falling through a sieve into a white bowl"
                fill
                loading="lazy"
                sizes="(min-width: 1024px) 320px, 80vw"
                className="object-cover object-center"
              />
            </div>
            <figcaption className="mt-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              Slowly stone-milled in small batches
            </figcaption>
          </figure>
        }
      >
        <EditorialFacts
          surface="paper"
          rows={[
            {
              label: "Grown",
              value: `In a family-owned tea garden inside ${fanjingshan.name}, a UNESCO World Heritage Site`,
            },
            { label: "Farmed", value: brand.farmingShort },
            {
              label: "Shaded",
              value: "Before the spring harvest, to deepen colour and umami",
            },
            {
              label: "Picked",
              value: "By hand, youngest leaves for the higher grades",
            },
            { label: "Milled", value: "Slowly stone-milled into fine powder" },
            { label: "Packed", value: "Sealed 30g tins and 100g pouches" },
            { label: "Producer", value: brand.legalName },
            { label: "Importer", value: brand.importer },
          ]}
        />
      </EditorialRow>

      <EditorialRow label="Taste it" title="Find your grade" surface="paper">
        <p>
          Five matcha grades and a roasted hojicha, named for the climb from the
          mist at the foot of the mountain to its summit. Start with the one
          that suits how you drink matcha.
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-4">
          <LocalizedClientLink href="/find-your-matcha" className="btn-ink">
            Find your matcha
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/store"
            className="font-mono text-xs uppercase tracking-[0.14em] text-ink border-b border-mist-strong pb-1.5 transition-colors hover:text-matcha hover:border-matcha"
          >
            Shop all grades →
          </LocalizedClientLink>
        </div>
      </EditorialRow>
    </>
  )
}
