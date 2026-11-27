import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SpecTable } from "@modules/common/components/label"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Our family tea garden & how it's made | ${brand.name}`,
  description: `Guirui matcha comes from a family-owned tea garden inside the ${fanjingshan.name} UNESCO World Heritage Site, shaded, hand-picked and finely milled in small batches.`,
  alternates: { canonical: canonicalUrl("/quality") },
}

export default function QualityPage() {
  return (
    <>
      <PageHeader
        eyebrow="Our garden"
        title="A family tea garden"
        image={photos.teaGarden}
        imageAlt="Terraced rows of tea bushes among forest and farm buildings on the slopes of Fanjing Mountain"
        intro={
          <p>
            Guirui matcha starts in a family-owned tea garden inside the{" "}
            {fanjingshan.name} UNESCO World Heritage Site. The same family
            tends the bushes and makes the matcha, so what reaches your bowl is
            the work of one garden, picked and milled in small batches.
          </p>
        }
      />

      <ContentRow label="Where it grows" title="Inside a protected mountain">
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
        <LocalizedClientLink href="/origin" className="btn-outline self-start">
          More about the mountain
        </LocalizedClientLink>
      </ContentRow>

      <ContentRow label="From leaf to tin" title="How the matcha is made">
        <p>
          Every step is done with care, and at a pace that suits the leaf.
        </p>
        <div className="grid gap-4 xsmall:grid-cols-2">
          <figure>
            <Image
              src={photos.shadedRows}
              alt="Long strips of shade netting covering rows of tea bushes"
              width={1260}
              height={887}
              sizes="(min-width: 512px) 33vw, 90vw"
              className="aspect-[4/3] w-full border-rule border-ink object-cover"
            />
            <figcaption className="mt-2 text-sm text-ink-muted">
              Shade netting over the tea rows.
            </figcaption>
          </figure>
          <figure>
            <Image
              src={photos.leavesUnderNetting}
              alt="Close-up of green tea shoots growing under shade netting"
              width={1260}
              height={944}
              sizes="(min-width: 512px) 33vw, 90vw"
              className="aspect-[4/3] w-full border-rule border-ink object-cover"
            />
            <figcaption className="mt-2 text-sm text-ink-muted">
              Tea shoots beneath the netting.
            </figcaption>
          </figure>
        </div>
        <SpecTable
          rows={[
            { label: "Grown", value: `In a family-owned tea garden inside ${fanjingshan.name}, a UNESCO World Heritage Site` },
            { label: "Farmed", value: brand.farmingShort },
            { label: "Shaded", value: "Before the spring harvest, to deepen colour and umami" },
            { label: "Picked", value: "By hand, youngest leaves for the higher grades" },
            { label: "Milled", value: "Finely milled into powder" },
            { label: "Packed", value: "Sealed 30g tins and 100g pouches" },
          ]}
        />
      </ContentRow>

      <ContentRow label="Taste it" title="Find your grade">
        <p>
          Five matcha grades and a roasted hojicha, named for the climb from the
          mist at the foot of the mountain to its summit. Start with the one
          that suits how you drink matcha.
        </p>
        <LocalizedClientLink href="/find-your-matcha" className="btn-ink self-start">
          Find your matcha
        </LocalizedClientLink>
      </ContentRow>
    </>
  )
}
