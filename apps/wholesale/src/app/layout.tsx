import { getBaseURL } from "@/lib/util/env"
import { Toaster } from "@medusajs/ui"
import { NextIntlClientProvider } from "next-intl"
import { getLocale, getTranslations } from "next-intl/server"
import type { Metadata } from "next"
import "@fontsource-variable/inter"
import "@fontsource-variable/oswald"
import "@fontsource/ibm-plex-mono/400.css"
import "@fontsource/ibm-plex-mono/500.css"
import "@/styles/globals.css"

const isStaging = process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  icons: { icon: "/favicon.ico" },
  robots: isStaging ? { index: false, follow: false } : undefined,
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
    <html lang={locale} data-mode="light">
      <body>
        <NextIntlClientProvider>
          {isStaging && (
            <div className="bg-ember px-4 py-2 text-center font-mono text-xs text-paper">
              {t("staging")}
            </div>
          )}
          <main className="relative">{children}</main>
          <Toaster className="z-[99999]" position="bottom-left" />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
