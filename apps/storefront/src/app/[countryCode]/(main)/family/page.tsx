import { Metadata } from "next"
import { notFound } from "next/navigation"

import { brand, fanjingshan, isStaging, photos } from "@lib/brand"
import { family, isFamilyPageReady } from "@lib/family"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SpecTable } from "@modules/common/components/label"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"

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
        <p className="border-b-rule border-ink bg-matcha-pale px-6 py-3 text-center text-sm">
          Draft preview: hidden from visitors until the family&apos;s content is
          added in src/lib/family.ts.
        </p>
      )}

      <PageHeader
        eyebrow="Our family"
        title={family.familyName ?? "The family who grows your matcha"}
        image={photo?.src ?? photos.teaGarden}
        imageAlt={
          photo?.alt ??
          "Terraced rows of tea bushes among forest and farm buildings on the slopes of Fanjing Mountain"
        }
        intro={
          <p>
            Every tin of Guirui matcha comes from one family&apos;s tea garden
            on {fanjingshan.name} in {fanjingshan.province}. The same family
            tends the bushes, picks the leaves and makes the matcha. This page
            is who they are.
          </p>
        }
      />

      {family.story && (
        <ContentRow label="Who we are" title="The people and the garden">
          <p>{family.story}</p>
          {family.members.length > 0 && (
            <SpecTable
              rows={family.members.map((member) => ({
                label: member.name,
                value: member.role,
              }))}
            />
          )}
        </ContentRow>
      )}

      {family.quote && (
        <section className="border-b-rule border-ink">
          <div className="content-container py-10 small:py-14">
            <figure className="max-w-3xl">
              <blockquote className="display text-3xl small:text-4xl">
                &ldquo;{family.quote.text}&rdquo;
              </blockquote>
              <figcaption className="mt-4 text-sm text-ink-muted">
                {family.quote.name}, {family.quote.role}
              </figcaption>
            </figure>
          </div>
        </section>
      )}

      <ContentRow label="How we work" title="What the work looks like">
        <p>
          Matcha asks for a few things done in a particular order, and the
          family does each of them by hand or on the family&apos;s own
          equipment.
        </p>
        <SpecTable
          rows={[
            { label: "Shade", value: "Before the spring harvest, to deepen colour and umami" },
            { label: "Pick", value: "By hand, youngest leaves for the higher grades" },
            { label: "Steam and dry", value: "The leaf is steamed, then dried" },
            { label: "Stone-mill", value: "Slowly ground into fine powder, in small batches" },
          ]}
        />
        {family.gardenDetail && <p>{family.gardenDetail}</p>}
        <LocalizedClientLink href="/quality" className="btn-outline self-start">
          See the full process
        </LocalizedClientLink>
      </ContentRow>

      <ContentRow label="Where we are" title="A garden inside a World Heritage Site">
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
        <LocalizedClientLink href="/origin" className="btn-outline self-start">
          More about the mountain
        </LocalizedClientLink>
      </ContentRow>

      {family.whySelling && (
        <ContentRow label="Why Guirui" title="Why we sell directly">
          <p>{family.whySelling}</p>
          <p>
            The tins are packed in China and imported to the United States by{" "}
            {brand.importer}, so you can write to us and get a real answer:{" "}
            {brand.email}.
          </p>
        </ContentRow>
      )}

      <ContentRow label="Taste it" title="Taste what the family makes">
        <p>
          Five matcha grades and a roasted hojicha, named for the climb from the
          mist at the foot of the mountain to its summit.
        </p>
        <div className="flex flex-wrap gap-3">
          <LocalizedClientLink href="/find-your-matcha" className="btn-ink">
            Find your matcha
          </LocalizedClientLink>
          <LocalizedClientLink href="/store" className="btn-outline">
            Shop all
          </LocalizedClientLink>
        </div>
      </ContentRow>
    </>
  )
}
