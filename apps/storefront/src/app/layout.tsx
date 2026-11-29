import { brand, fanjingshan, isStaging, organic } from "@lib/brand"
import { getBaseURL } from "@lib/util/env"
import { buildWebSiteJsonLd, serializeJsonLd } from "@lib/util/seo"
import { Metadata } from "next"
import Script from "next/script"
import "@fontsource-variable/inter"
import "@fontsource-variable/oswald"
import "@fontsource/baskervville/400-italic.css"
import "@fontsource/baskervville/400.css"
import "@fontsource/baskervville/500.css"
import "@fontsource/ibm-plex-mono/400.css"
import "@fontsource/ibm-plex-mono/500.css"
import "styles/globals.css"

const KLAVIYO_COMPANY_ID = process.env.NEXT_PUBLIC_KLAVIYO_COMPANY_ID
/** Google Search Console HTML-tag verification token; unset means no tag. */
const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: `${brand.name} | Matcha from a UNESCO World Heritage mountain`,
    template: `%s`,
  },
  description: `${brand.position} ${brand.farming}`,
  robots: isStaging ? { index: false, follow: false } : undefined,
  ...(GOOGLE_SITE_VERIFICATION
    ? { verification: { google: GOOGLE_SITE_VERIFICATION } }
    : {}),
  openGraph: {
    siteName: brand.name,
    type: "website",
    images: ["/images/fanjingshan/red-clouds-golden-summit.webp"],
  },
}

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: brand.name,
  legalName: brand.legalName,
  url: getBaseURL(),
  email: brand.email,
  description: brand.position,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Tongren",
    addressRegion: "Guizhou",
    addressCountry: "CN",
  },
  ...(organic.certified && organic.certifier
    ? {
        hasCertification: {
          "@type": "Certification",
          name: "Organic",
          issuedBy: { "@type": "Organization", name: organic.certifier },
        },
      }
    : {}),
  knowsAbout: [`${fanjingshan.name} matcha`, "Matcha", "Hojicha"],
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light">
      <body>
        <main className="relative">{props.children}</main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildWebSiteJsonLd()),
          }}
        />
        {KLAVIYO_COMPANY_ID && (
          <Script
            id="klaviyo-onsite"
            strategy="afterInteractive"
            src={`https://static.klaviyo.com/onsite/js/klaviyo.js?company_id=${encodeURIComponent(KLAVIYO_COMPANY_ID)}`}
          />
        )}
      </body>
    </html>
  )
}
