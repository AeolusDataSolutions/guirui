import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import { companyAccess } from "@/lib/util/company-status"
import { toJsonLd } from "@/lib/util/json-ld"
import { getSiteOrigin, listCountryCodes, STORE_NAME } from "@/lib/util/site"
import { getTranslations } from "next-intl/server"
import Hero from "@/modules/home/components/hero"
import TeaRange from "@/modules/home/components/tea-range"
import { Metadata } from "next"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [origin, regions, t] = await Promise.all([
    getSiteOrigin(),
    listRegions(),
    getTranslations(),
  ])

  return {
    title: t("Layout.brand"),
    description: t("Home.description"),
    alternates: {
      canonical: `${origin}/${countryCode}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": origin,
      },
    },
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params

  const { countryCode } = params

  const [origin, customer] = await Promise.all([
    getSiteOrigin(),
    retrieveCustomer(),
  ])
  const access = companyAccess(customer)
  const homeUrl = `${origin}/${countryCode}`
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: STORE_NAME,
      url: origin,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
    },
  ]

  return (
    <div className="flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <Hero access={access} />
      <TeaRange access={access} />
    </div>
  )
}
