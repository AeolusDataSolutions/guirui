import { Metadata } from "next"
import Image from "next/image"

import { brand, fanjingshan, photos } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import { EditorialFacts, EditorialMetaStrip } from "@modules/editorial/editorial-facts"
import { EditorialSplitHeader } from "@modules/editorial/editorial-header"
import { EditorialSpread } from "@modules/editorial/editorial-spread"

export const metadata: Metadata = {
  title: `Origin: Fanjing Mountain | ${brand.name}`,
  description: `Guirui matcha is grown on a ${brand.farmDescriptor} entirely inside Fanjing Mountain, a UNESCO World Heritage Site in Guizhou, China.`,
  alternates: { canonical: canonicalUrl("/origin") },
}

const MOUNTAIN_GALLERY = [
  {
    src: photos.cliffPavilion,
    alt: "A red temple pavilion on a green mountainside below misty cliffs",
    caption: "Misty cliffs · Fanjing Mountain",
  },
  {
    src: photos.summitTemple,
    alt: "Temple halls on the summit of Fanjing Mountain with clouds in the valley below",
    caption: "Summit halls above the cloud line",
  },
  {
    src: photos.summitAerial,
    alt: "Temple buildings on a sheer summit of Fanjing Mountain, above the clouds",
    caption: "The Golden Summit spire",
  },
]

export default function OriginPage() {
  return (
    <>
      <EditorialSplitHeader
        eyebrow={`Origin · ${fanjingshan.province}`}
        title={fanjingshan.name}
        image={photos.redClouds}
        imageAlt="The twin peaks of the Red Clouds Golden Summit on Fanjing Mountain, joined by a stone bridge, above the clouds"
        imageCaption="Red Clouds Golden Summit · Fanjing Mountain, Guizhou"
        imageAspect="portrait"
        imageClassName="object-cover object-center"
        intro={
          <p>
            Fanjing Mountain ({fanjingshan.chineseName}) rises out of the cloud
            forests of northeastern Guizhou. It has been a UNESCO Biosphere
            Reserve since {fanjingshan.biosphereYear} and a UNESCO World
            Heritage Site since {fanjingshan.heritageYear}. Our farm sits
            entirely inside the protected site.
          </p>
        }
        meta={
          <EditorialMetaStrip
            items={[
              { label: "Location", value: "Tongren, Guizhou" },
              {
                label: "Protected",
                value: `UNESCO WHS ${fanjingshan.heritageYear}`,
              },
              { label: "Cultivation", value: brand.farmingShort },
            ]}
          />
        }
      />

      <EditorialSpread
        eyebrow="The place"
        title="An island in the clouds"
        image={photos.caveOverlook}
        imageAlt="A temple-topped peak of Fanjing Mountain rising above the clouds, framed by a rock overhang"
        imageCaption={`Biosphere Reserve since ${fanjingshan.biosphereYear} · Cloud forest habitat`}
        imagePosition="left"
        imageAspect="portrait"
        imageClassName="object-cover object-[38%_center]"
        surface="paper-deep"
      >
        <p>
          Fanjing Mountain stands alone above the surrounding hills, wrapped in
          mist for much of the year. That isolation is why UNESCO protects it:
          ancient forests, rare plants and animals such as the Guizhou
          snub-nosed monkey, which lives nowhere else on earth.
        </p>
        <p>
          It is also a sacred Buddhist mountain, with temples built on its
          sheerest peaks. Pilgrims have climbed it for centuries.
        </p>
      </EditorialSpread>

      <section
        aria-label="Photographs from Fanjing Mountain and the tea garden"
        className="border-b border-mist bg-paper-light"
      >
        <div className="content-container py-12 small:py-20 flex flex-col gap-8">
          <div className="flex flex-col small:flex-row small:items-end justify-between gap-4">
            <div className="flex flex-col gap-2 max-w-[480px]">
              <Eyebrow>Field notes · Real terrain</Eyebrow>
              <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
                One tea garden inside a protected mountain
              </h2>
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              {fanjingshan.province} · {fanjingshan.heritageLine}
            </p>
          </div>

          <figure>
            <div className="relative w-full aspect-[16/9] small:aspect-[21/10] overflow-hidden border border-mist bg-paper-deep">
              <Image
                src={photos.teaGarden}
                alt="Terraced rows of tea bushes among forest and farm buildings on the slopes of Fanjing Mountain"
                fill
                loading="lazy"
                sizes="(min-width: 1440px) 1344px, (min-width: 1024px) 92vw, 100vw"
                className="object-cover object-center"
              />
            </div>
            <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              The Guirui tea garden and farm buildings nestled among forest rows
            </figcaption>
          </figure>

          <div className="grid small:grid-cols-3 gap-6">
            {MOUNTAIN_GALLERY.map((photo) => (
              <figure key={photo.src} className="flex flex-col gap-2.5">
                <div className="relative aspect-[3/2] overflow-hidden border border-mist bg-paper-deep">
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    loading="lazy"
                    sizes="(min-width: 1024px) 29vw, 100vw"
                    className="object-cover object-center"
                  />
                </div>
                <figcaption className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                  {photo.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <EditorialSpread
        eyebrow="The farm"
        title={`A ${brand.farmDescriptor}`}
        image={photos.harvestPickers}
        imageAlt="Tea pickers gathering leaves among the rows in the Guirui garden"
        imageCaption="Picking tea in the Guirui garden"
        imagePosition="right"
        imageAspect="portrait"
        surface="paper"
      >
        <p>
          We are one independent grower working one plot inside the protected
          zone. There is no co-op blending and no buying in from other farms,
          and we cannot clear more land, so the size of every harvest is set by
          the mountain.
        </p>
        <p>
          The tea bushes are shaded before the spring pick, the leaves are
          picked by hand, steamed, dried and finely milled into powder.{" "}
          {brand.farming}
        </p>
        <EditorialFacts
          className="mt-2"
          rows={[
            {
              label: "Origin",
              value: `${fanjingshan.name}, Tongren, ${fanjingshan.province}`,
            },
            {
              label: "Designations",
              value: `UNESCO Biosphere Reserve (${fanjingshan.biosphereYear}) · World Heritage Site (${fanjingshan.heritageYear})`,
            },
            { label: "Cultivation", value: brand.farmingShort },
            {
              label: "Harvest",
              value: "Single plot · shaded, hand-picked, steamed, dried and finely milled",
            },
            { label: "Producer", value: brand.legalName },
            { label: "Importer", value: brand.importer },
          ]}
        />
      </EditorialSpread>

      <EditorialSpread
        eyebrow="The tradition"
        title="Back where it began"
        image={photos.whisking}
        imageAlt="A bamboo whisk frothing bright green matcha in a dark bowl"
        imageCaption="Whisked tea culture returned to its Chinese mountain roots"
        imagePosition="left"
        imageAspect="portrait"
        surface="paper-deep"
      >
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
        <p>
          Our garden produces a ceremonial matcha and a roasted hojicha in 30g
          refillable tins and 12-stick packs.
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-4">
          <LocalizedClientLink href="/store" className="btn-ink">
            Shop the teas
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/quality"
            className="font-mono text-xs uppercase tracking-[0.14em] text-ink border-b border-mist-strong pb-1.5 transition-colors hover:text-matcha hover:border-matcha"
          >
            How it&apos;s made →
          </LocalizedClientLink>
        </div>
      </EditorialSpread>
    </>
  )
}
