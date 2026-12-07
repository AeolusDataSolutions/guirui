import { brand, isStaging } from "@lib/brand"
import { getBaseURL } from "@lib/util/env"
import {
  HOME_META_DESCRIPTION,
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

const DEFAULT_FACEBOOK_DOMAIN_VERIFICATION = "a4p7dtushwyvw5gonmlnoka9fzn58y"

/** Meta Business Portfolio HTML-tag domain verification token. */
const FACEBOOK_DOMAIN_VERIFICATION =
  process.env.NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION?.trim() ||
  DEFAULT_FACEBOOK_DOMAIN_VERIFICATION

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: `${brand.name} | Matcha from a UNESCO World Heritage mountain`,
    template: `%s`,
  },
  description: HOME_META_DESCRIPTION,
  robots: isStaging ? { index: false, follow: false } : undefined,
  ...(GOOGLE_SITE_VERIFICATION
    ? { verification: { google: GOOGLE_SITE_VERIFICATION } }
    : {}),
  ...(FACEBOOK_DOMAIN_VERIFICATION
    ? {
        other: {
          "facebook-domain-verification": FACEBOOK_DOMAIN_VERIFICATION,
        },
      }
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
