import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"

export default async function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const t = await getTranslations("Layout")

  return (
    <div className="mb-2 w-full bg-paper relative small:min-h-screen">
      <div className="h-16 bg-paper">
        <nav className="flex h-full items-center content-container justify-between">
          <LocalizedClientLink
            className="display text-3xl hover:text-matcha-dark"
            href="/"
          >
            {t("wordmark")}
          </LocalizedClientLink>
        </nav>
      </div>
      <div className="relative bg-paper" data-testid="checkout-container">
        {children}
      </div>
    </div>
  )
}
