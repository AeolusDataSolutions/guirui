import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import Wordmark from "@/modules/common/components/wordmark"
import { getTranslations } from "next-intl/server"

export default async function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const t = await getTranslations("Layout")

  return (
    <div className="mb-2 w-full bg-paper relative small:min-h-screen">
      <header className="h-16 border-b border-mist bg-paper">
        <nav className="flex h-full items-center content-container justify-between">
          <LocalizedClientLink
            className="inline-flex min-h-11 items-center hover:text-matcha"
            aria-label={t("brand")}
            href="/"
          >
            <Wordmark className="block h-auto w-[88px] small:w-[130px]" />
          </LocalizedClientLink>
        </nav>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="relative bg-paper"
        data-testid="checkout-container"
      >
        {children}
      </main>
    </div>
  )
}
