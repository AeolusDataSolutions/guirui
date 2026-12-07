import { Metadata } from "next"

import { brand } from "@lib/brand"
import { buildAlternates, buildOpenGraph } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PageHeader, { ContentRow } from "@modules/content/components/page-header"
import PartnershipForm from "@modules/marketing/components/partnership-form"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await params
  const title = `Partner with us | ${brand.name}`
  const description = `Cafés, studios, makers and creators: tell ${brand.name} how you would like to work together, from tastings and sampling to collaborations and gifting.`
  return {
    title,
    description,
    alternates: buildAlternates("/partners", countryCode),
    openGraph: buildOpenGraph({
      title,
      description,
      path: "/partners",
      countryCode,
    }),
  }
}

export default async function PartnersPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await params
  return (
    <>
      <PageHeader
        title="Grow something with us"
        intro={
          <p>
            It takes a village to raise a tea farm. If you run a café, a
            studio, a kitchen or a community, you could be part of ours. Tell
            us what you have in mind.
          </p>
        }
      />

      <ContentRow title="On your café menu">
        <p>
          Pour {brand.name} at your counter and we will help you tell guests
          where the leaf was grown and who picked it. If you would like to
          stock it, you can{" "}
          <a href={wholesaleUrl("/apply", countryCode)} className="underline underline-offset-4">
            apply for a wholesale account
          </a>
          .
        </p>
      </ContentRow>

      <ContentRow title="Tastings and pop-ups">
        <p>
          Hosting a market, a supper or a shop day? We would love to pour
          matcha alongside you and talk about the mountain it comes from.
        </p>
      </ContentRow>

      <ContentRow title="Share a first cup">
        <p>
          Our single-serve 2 g sticks suit yoga studios, run clubs, coworking
          spaces and events, anywhere people might try matcha for the first
          time.
        </p>
      </ContentRow>

      <ContentRow title="Make something together">
        <p>
          Bakeries, food makers and kitchens: if you want to cook or bake with
          our matcha, we would like to hear what you are planning.
        </p>
      </ContentRow>

      <ContentRow title="Corporate gifting">
        <p>
          The Ritual Set and our tins make a considered gift for a team or a
          client. Tell us who it is for and when you need it.
        </p>
      </ContentRow>

      <ContentRow title="Writers, makers and tea people">
        <p>
          Our founding ambassador program is open to people who already love our
          matcha. See how it works and{" "}
          <LocalizedClientLink href="/ambassadors" className="underline underline-offset-4">
            join us today
          </LocalizedClientLink>
          .
        </p>
      </ContentRow>

      <ContentRow title="Tell us your idea">
        <PartnershipForm />
      </ContentRow>
    </>
  )
}
