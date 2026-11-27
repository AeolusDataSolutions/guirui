import { getBaseURL } from "@/lib/util/env"
import { Toaster } from "@medusajs/ui"
import { NextIntlClientProvider } from "next-intl"
import { getLocale } from "next-intl/server"
import type { Metadata } from "next"
import "@fontsource-variable/inter"
import "@fontsource-variable/oswald"
import "@fontsource/ibm-plex-mono/400.css"
import "@fontsource/ibm-plex-mono/500.css"
import "@/styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await getLocale()

  return (
    <html lang={locale} data-mode="light">
      <body>
        <NextIntlClientProvider>
          <main className="relative">{children}</main>
          <Toaster className="z-[99999]" position="bottom-left" />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
