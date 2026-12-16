import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand, fanjingshan, isStaging, photos } from "@lib/brand"
import { family, isFamilyPageReady } from "@lib/family"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import { EmailLink } from "@modules/common/components/email-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { EditorialFacts, EditorialMetaStrip } from "@modules/editorial/editorial-facts"
import { EditorialSplitHeader } from "@modules/editorial/editorial-header"
import { EditorialSpread } from "@modules/editorial/editorial-spread"

const ready = isFamilyPageReady(family)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Meet the family behind Guirui matcha | ${brand.name}`
  const description = `${brand.name} is grown and milled by one family inside ${fanjingshan.name}, a UNESCO World Heritage Site in Guizhou. Meet the people behind every batch.`
  return {
    title,
    description,
    alternates: buildAlternates("/family", countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: "/family",
      countryCode,
    }),
    // Hidden from search until the family has supplied their own content.
    robots: ready ? undefined : { index: false, follow: false },
  }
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
        <p className="border-b border-mist bg-paper-deep px-5 small:px-12 py-3 text-center text-ink text-storefront-small">
          Draft preview: hidden from visitors until the family&apos;s content is
          added in src/lib/family.ts.
        </p>
      )}

      <EditorialSplitHeader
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
          <div className="content-container py-12 small:py-16">
            <figure className="max-w-[680px]">
              <blockquote className="font-serif italic text-storefront-mobile-heading small:text-storefront-section text-ink">
                &ldquo;{family.quote.text}&rdquo;
              </blockquote>
              <figcaption className="mt-5 label-eyebrow">
                {family.quote.name} · {family.quote.role}
              </figcaption>
            </figure>
          </div>
        </section>
      )}

      <EditorialSpread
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
              value: "Hand-picked",
            },
            { label: "Steam and dry", value: "The leaf is steamed, then dried" },
            { label: "Mill", value: "Finely milled into powder, in small batches" },
          ]}
        />
        {family.gardenDetail && <p>{family.gardenDetail}</p>}
        <div className="pt-1">
          <LocalizedClientLink href="/origin#garden" className="btn-secondary">
            See the full process
          </LocalizedClientLink>
        </div>
      </EditorialSpread>

      <EditorialSpread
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
          <LocalizedClientLink href="/origin" className="btn-secondary">
            More about the mountain
          </LocalizedClientLink>
        </div>
      </EditorialSpread>

      {family.whySelling && (
        <EditorialSpread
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
            <EmailLink
              email={brand.email}
              className="underline underline-offset-4 hover:text-matcha"
            />
            .
          </p>
        </EditorialSpread>
      )}

      <section className="border-b border-mist bg-paper-light">
        <div className="content-container py-12 small:py-16 grid small:grid-cols-12 gap-8 items-center">
          <div className="small:col-span-6 flex flex-col gap-3 max-w-[480px]">
            <h2 className="editorial-heading">
              Taste what the family makes
            </h2>
            <p className="text-base text-ink-soft leading-relaxed">
              The family makes a ceremonial matcha and a light-roast hojicha,
              available in a 30 g refillable tin and 30 g refills.
            </p>
          </div>
          <div className="small:col-span-6 flex flex-wrap gap-3 small:justify-end">
            <LocalizedClientLink href="/#lineup" className="btn-ink">
              Shop the teas
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </>
  )
}
