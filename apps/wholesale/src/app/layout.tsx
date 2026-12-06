import { getBaseURL } from "@/lib/util/env"
import { Toaster } from "@medusajs/ui"
import { NextIntlClientProvider } from "next-intl"
import { getLocale, getTranslations } from "next-intl/server"
import type { Metadata } from "next"
import { Suspense } from "react"
import PostHogProvider from "@/modules/layout/components/posthog-provider"
import { baskervville, montserrat } from "./fonts"
import "@/styles/globals.css"

const isStaging = process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  description:
    "Direct from our family’s tea garden on Fanjing Mountain, Guizhou: 1 kg wholesale matcha and roasted hojicha for cafés, bakeries and kitchens across the United States and Canada.",
  robots: isStaging ? { index: false, follow: false } : undefined,
  openGraph: {
    siteName: "Guirui Matcha",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("Layout"),
  ])

  return (
    <html lang={locale} data-mode="light" className={`${montserrat.variable} ${baskervville.variable}`}>
      <body>
        <NextIntlClientProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100000] focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
          >
            {t("skipToContent")}
          </a>
          {isStaging && (
            <div className="inverse-surface bg-ink text-paper">
              <p className="content-container flex h-8 items-center justify-center text-center text-xs">
                {t("staging")}
              </p>
            </div>
          )}
          {children}
          <Toaster className="z-[99999]" position="bottom-left" />
          <Suspense fallback={null}>
            <PostHogProvider />
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
