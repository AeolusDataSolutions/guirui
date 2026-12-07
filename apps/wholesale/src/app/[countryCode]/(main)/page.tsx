import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import { companyAccess } from "@/lib/util/company-status"
import { faireDirectUrl } from "@/lib/util/faire-direct"
import {
  buildSameAs,
  buildWholesaleOrganizationJsonLd,
  parseSameAsEnv,
  toJsonLd,
} from "@/lib/util/json-ld"
import { retailOrigin } from "@/lib/util/retail-links"
import {
  DEFAULT_COUNTRY_CODE,
  HOME_META_DESCRIPTION,
  buildWholesaleOpenGraph,
  getDefaultCountryCode,
  getSiteOrigin,
  listCountryCodes,
  STORE_NAME,
} from "@/lib/util/site"
import { getTranslations } from "next-intl/server"
import Hero from "@/modules/home/components/hero"
import TeaRange from "@/modules/home/components/tea-range"
import WholesaleCta from "@/modules/home/components/wholesale-cta"
import WholesaleQuestions from "@/modules/home/components/wholesale-questions"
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

  const defaultCountry = getDefaultCountryCode(regions) || DEFAULT_COUNTRY_CODE
  const title = t("Layout.brand")
  const description = HOME_META_DESCRIPTION

  return {
    title,
    description,
    alternates: {
      canonical: `${origin}/${countryCode}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": `${origin}/${defaultCountry}`,
      },
    },
    openGraph: buildWholesaleOpenGraph({
      origin,
      countryCode,
      path: "",
      title,
      description,
    }),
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
  const sameAs = buildSameAs(
    [
      retailOrigin,
      faireDirectUrl(process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL),
      faireDirectUrl(process.env.NEXT_PUBLIC_FAIRE_DIRECT_URL_CA),
      ...parseSameAsEnv(process.env.NEXT_PUBLIC_SAME_AS_URLS),
    ],
    origin
  )
  const structuredData = [
    buildWholesaleOrganizationJsonLd({
      origin,
      name: STORE_NAME,
      legalName: "Guizhou Gui Rui Agricultural Development Co., Ltd.",
      email: "cafes@guiruimatcha.com",
      sameAs,
    }),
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
      <WholesaleQuestions access={access} />
      <WholesaleCta access={access} />
    </div>
  )
}
