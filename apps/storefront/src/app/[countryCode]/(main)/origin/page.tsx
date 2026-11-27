import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

export const metadata: Metadata = {
  title: `Origin: Fanjing Mountain | ${brand.name}`,
  description: `Guirui matcha is grown on a ${brand.farmDescriptor} entirely inside Fanjing Mountain, a UNESCO World Heritage Site in Guizhou, China.`,
  alternates: { canonical: canonicalUrl("/origin") },
}

export default function OriginPage() {
  return (
    <>
      <PageHeader
        eyebrow={`Origin · ${fanjingshan.province}`}
        title="Fanjing Mountain"
        image={photos.redClouds}
        imageAlt="The twin peaks of the Red Clouds Golden Summit on Fanjing Mountain, joined by a stone bridge, above the clouds"
        intro={
          <p>
            Fanjing Mountain ({fanjingshan.chineseName}) rises out of the cloud
            forests of northeastern Guizhou. It has been a UNESCO Biosphere
            Reserve since {fanjingshan.biosphereYear} and a UNESCO World
            Heritage Site since {fanjingshan.heritageYear}. Our farm sits
            entirely inside the protected site.
          </p>
        }
      />

      <ContentRow label="The place" title="An island in the clouds">
        <p>
          Fanjing Mountain stands alone above the surrounding hills, wrapped in
          mist for much of the year. That isolation is why UNESCO protects it:
          ancient forests, rare plants and animals such as the Guizhou
          snub-nosed monkey, which lives nowhere else on earth.
        </p>
        <p>
          It is also a sacred Buddhist mountain, with temples built on its
          sheerest peaks. Pilgrims have climbed it for centuries; the names of
          our grades follow the same path, from the mist at the foot to the
          summit.
        </p>
      </ContentRow>

      <section className="border-b-rule border-ink grid xsmall:grid-cols-3 gap-[1.5px] bg-ink">
        {[
          { src: photos.cliffPavilion, alt: "A red temple pavilion on a green mountainside below misty cliffs" },
          { src: photos.summitTemple, alt: "Temple halls on the summit of Fanjing Mountain with clouds in the valley below" },
          { src: photos.summitAerial, alt: "Temple buildings on a sheer summit of Fanjing Mountain, above the clouds" },
        ].map((p) => (
          <div key={p.src} className="relative aspect-[4/3] bg-paper-deep">
            <Image src={p.src} alt={p.alt} fill sizes="(min-width: 512px) 33vw, 100vw" className="object-cover" />
          </div>
        ))}
      </section>

      <ContentRow label="The farm" title={`A ${brand.farmDescriptor}`}>
        <div className="grid items-start gap-5 xsmall:grid-cols-[3fr_2fr]">
          <div className="flex flex-col gap-4">
            <p>
              We are one independent grower working one plot inside the protected
              zone. There is no co-op blending and no buying in from other farms,
              and we cannot clear more land, so the size of every harvest is set by
              the mountain.
            </p>
            <p>
              The tea bushes are shaded before the spring pick, the leaves are
              picked by hand, steamed, dried and finely milled into powder.
              {" "}{brand.farming}
            </p>
          </div>
          <figure className="w-full max-w-xs">
            <Image
              src={photos.harvestPickers}
              alt="Tea pickers gathering leaves among the rows in the Guirui garden"
              width={958}
              height={1440}
              sizes="(min-width: 512px) 25vw, 80vw"
              className="h-auto w-full border-rule border-ink"
            />
            <figcaption className="mt-2 text-sm text-ink-muted">
              Picking tea in the Guirui garden.
            </figcaption>
          </figure>
        </div>
      </ContentRow>

      <ContentRow label="The tradition" title="Back where it began">
        <p>
          Whisking powdered tea into a froth was the height of tea culture in
          Song-dynasty China. In 1191 the monk Eisai carried tea seeds and the
          whisking ritual from China to Japan, where it grew into the matcha
          tradition the world knows today.
        </p>
        <p>
          We are proud of both histories. Guirui brings whisked green tea back
          to the Chinese mountains where the practice started, grown in a place
          protected for the whole world.
        </p>
        <LocalizedClientLink href="/find-your-matcha" className="btn-ink self-start mt-2">
          Find your grade
        </LocalizedClientLink>
      </ContentRow>
    </>
  )
}
