import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand, fanjingshan, isStaging, photos } from "@lib/brand"
import { family, isFamilyPageReady } from "@lib/family"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import { EditorialFacts, EditorialMetaStrip } from "@modules/editorial/editorial-facts"
import { EditorialSplitHeader } from "@modules/editorial/editorial-header"
import { EditorialSpread } from "@modules/editorial/editorial-spread"

const ready = isFamilyPageReady(family)

export const metadata: Metadata = {
  title: `Meet the family behind Guirui matcha | ${brand.name}`,
  description: `Guirui matcha is grown and made by one family in a tea garden inside the ${fanjingshan.name} World Heritage Site. Meet the people who pick, steam and stone-mill every batch.`,
  alternates: { canonical: canonicalUrl("/family") },
  // Hidden from search until the family has supplied their own content.
  robots: ready ? undefined : { index: false, follow: false },
}

export default function FamilyPage() {
  // Real visitors never see an unfinished page. Staging shows whatever exists
  // so the family can review it.
  if (!ready && !isStaging) {
    notFound()
  }

  const photo = family.groupPhoto

  return (
    <>
      {!ready && (
        <p className="border-b border-mist bg-matcha-pale px-5 small:px-12 py-3 text-center font-mono text-xs text-ink">
          Draft preview: hidden from visitors until the family&apos;s content is
          added in src/lib/family.ts.
        </p>
      )}

      <EditorialSplitHeader
        eyebrow="Our family"
        title={family.familyName ?? "The family who grows your matcha"}
        image={photo?.src ?? photos.teaGarden}
        imageAlt={
          photo?.alt ??
          "Terraced rows of tea bushes among forest and farm buildings on the slopes of Fanjing Mountain"
        }
        imageCaption={
          photo
            ? photo.alt
            : `The Guirui tea garden inside ${fanjingshan.name}`
        }
        imageAspect="portrait"
        imageClassName={
          photo ? "object-cover object-center" : "object-cover object-[46%_45%]"
        }
        intro={
          <p>
            Every tin of Guirui matcha comes from one family&apos;s tea garden
            on {fanjingshan.name} in {fanjingshan.province}. The same family
            tends the bushes, picks the leaves and makes the matcha. This page
            is who they are.
          </p>
        }
        meta={
          <EditorialMetaStrip
            items={[
              { label: "Garden", value: `${fanjingshan.name}, Guizhou` },
              { label: "Farming", value: brand.farmingShort },
              { label: "Direct import", value: "San Francisco, CA" },
            ]}
          />
        }
      />

      {family.story && (
        <EditorialSpread
          eyebrow="Who we are"
          title="The people and the garden"
          image={photos.sifting}
          imageAlt="Fine green matcha powder falling through a sieve into a white bowl"
          imageCaption="Prepared and milled in small batches"
          imagePosition="left"
          imageAspect="portrait"
          surface="paper-deep"
        >
          <p>{family.story}</p>
          {family.members.length > 0 && (
            <EditorialFacts
              className="mt-2"
              rows={family.members.map((member) => ({
                label: member.name,
                value: member.role,
              }))}
            />
          )}
        </EditorialSpread>
      )}

      {family.quote && (
        <section className="border-b border-mist bg-paper-light">
          <div className="content-container py-14 small:py-20">
            <figure className="max-w-[680px]">
              <blockquote className="font-serif italic text-2xl xsmall:text-3xl small:text-4xl leading-[1.28] text-ink">
                &ldquo;{family.quote.text}&rdquo;
              </blockquote>
              <figcaption className="mt-5 font-mono text-xs uppercase tracking-[0.12em] text-ink-muted">
                {family.quote.name} · {family.quote.role}
              </figcaption>
            </figure>
          </div>
        </section>
      )}

      <EditorialSpread
        eyebrow="How we work"
        title="What the work looks like"
        image={photos.whisking}
        imageAlt="A bamboo whisk frothing bright green matcha in a dark bowl"
        imageCaption="From shaded spring shoot to bowl"
        imagePosition="right"
        imageAspect="portrait"
        surface="paper"
      >
        <p>
          Matcha asks for a few things done in a particular order, and the
          family does each of them by hand or on the family&apos;s own
          equipment.
        </p>
        <EditorialFacts
          rows={[
            {
              label: "Shade",
              value: "Before the spring harvest, to deepen colour and umami",
            },
            {
              label: "Pick",
              value: "By hand, youngest leaves for the higher grades",
            },
            { label: "Steam and dry", value: "The leaf is steamed, then dried" },
            {
              label: "Stone-mill",
              value: "Slowly ground into fine powder, in small batches",
            },
          ]}
        />
        {family.gardenDetail && <p>{family.gardenDetail}</p>}
        <div className="pt-1">
          <LocalizedClientLink href="/quality" className="btn-outline">
            See the full process
          </LocalizedClientLink>
        </div>
      </EditorialSpread>

      <EditorialSpread
        eyebrow="Where we are"
        title="A garden inside a World Heritage Site"
        image={photos.caveOverlook}
        imageAlt="A temple-topped peak of Fanjing Mountain rising above the clouds, framed by a rock overhang"
        imageCaption={`${fanjingshan.name} · ${fanjingshan.heritageLine}`}
        imagePosition="left"
        imageAspect="portrait"
        imageClassName="object-cover object-[38%_center]"
        surface="paper-deep"
      >
        <p>
          The garden sits inside {fanjingshan.name}, a UNESCO Biosphere Reserve
          since {fanjingshan.biosphereYear} and a World Heritage Site since{" "}
          {fanjingshan.heritageYear}. The mountain is wrapped in mist and forest
          for much of the year.
        </p>
        <p>
          Because the site is protected, the garden cannot just be made bigger.
          The mountain sets the size of the harvest, which is why we make matcha
          in small batches.
        </p>
        <EditorialFacts
          surface="paper"
          rows={[
            { label: "Reserve", value: `UNESCO Biosphere (${fanjingshan.biosphereYear})` },
            { label: "World Heritage", value: `Inscribed ${fanjingshan.heritageYear}` },
            { label: "Producer", value: brand.legalName },
          ]}
        />
        <div className="pt-1">
          <LocalizedClientLink href="/origin" className="btn-outline">
            More about the mountain
          </LocalizedClientLink>
        </div>
      </EditorialSpread>

      {family.whySelling && (
        <EditorialSpread
          eyebrow="Why Guirui"
          title="Why we sell directly"
          image={photos.cliffPavilion}
          imageAlt="A red temple pavilion on a green mountainside below misty cliffs"
          imageCaption="Direct from Guizhou to North America"
          imagePosition="right"
          imageAspect="portrait"
          surface="paper"
        >
          <p>{family.whySelling}</p>
          <p>
            The tins are packed in China and imported to the United States by{" "}
            {brand.importer}, so you can write to us and get a real answer:{" "}
            <a
              href={`mailto:${brand.email}`}
              className="underline underline-offset-4 hover:text-matcha"
            >
              {brand.email}
            </a>
            .
          </p>
        </EditorialSpread>
      )}

      <section className="border-b border-mist bg-paper-light">
        <div className="content-container py-14 small:py-20 grid small:grid-cols-12 gap-8 items-center">
          <div className="small:col-span-6 flex flex-col gap-3 max-w-[480px]">
            <Eyebrow>Taste it</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
              Taste what the family makes
            </h2>
            <p className="text-base text-ink-soft leading-relaxed">
              Five matcha grades and a roasted hojicha, named for the climb from
              the mist at the foot of the mountain to its summit.
            </p>
          </div>
          <div className="small:col-span-6 flex flex-wrap gap-3 small:justify-end">
            <LocalizedClientLink href="/find-your-matcha" className="btn-ink">
              Find your matcha
            </LocalizedClientLink>
            <LocalizedClientLink href="/store" className="btn-outline">
              Shop all
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </>
  )
}
