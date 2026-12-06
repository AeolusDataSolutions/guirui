import { brand, isStaging } from "@lib/brand"
import { getBaseURL } from "@lib/util/env"
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
} from "@lib/util/seo"
import CookieNotice from "@modules/layout/components/cookie-notice"
import PostHogProvider from "@modules/layout/components/posthog-provider"
import { Metadata } from "next"
import { Suspense } from "react"
import { baskervville, montserrat } from "./fonts"
import "styles/globals.css"

const DEFAULT_GOOGLE_SITE_VERIFICATION =
  "KDmh3sKPtl7WlhuDS54nCB0TNZKdQbYcTjtn3K9kRAQ"

/** Google Search Console / Merchant Center HTML-tag verification token. */
const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ||
  DEFAULT_GOOGLE_SITE_VERIFICATION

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
  },
  twitter: {
    card: "summary_large_image",
  },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light" className={`${montserrat.variable} ${baskervville.variable}`}>
      <body>
        <a
          href="#main-content"
          className="skip-link fixed left-4 top-4 z-[1000] bg-paper px-4 py-2 text-ink"
        >
          Skip to content
        </a>
        {props.children}
        <CookieNotice />
        <Suspense fallback={null}>
          <PostHogProvider />
        </Suspense>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildOrganizationJsonLd()),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildWebSiteJsonLd()),
          }}
        />
      </body>
    </html>
  )
}
