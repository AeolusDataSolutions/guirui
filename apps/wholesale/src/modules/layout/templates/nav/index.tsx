import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import NavLinks, { MobileNavLinks } from "@/modules/layout/components/nav-links"
import NavSessionActions from "@/modules/layout/components/nav-session-actions"
import Wordmark from "@/modules/common/components/wordmark"
import { getTranslations } from "next-intl/server"

export async function NavigationHeader() {
  const t = await getTranslations("Layout")

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-mist bg-paper">
      <nav
        aria-label={t("primaryNavigation")}
        className="content-container flex h-full items-center justify-between text-sm small:grid small:grid-cols-[1fr_auto_1fr]"
      >
        <div className="flex h-full items-center gap-1">
          <MobileNavLinks />
          <LocalizedClientLink
            href="/"
            aria-label={t("brand")}
            className="inline-flex min-h-11 items-center hover:text-matcha"
          >
            <Wordmark className="block h-auto w-[88px] xsmall:w-28 small:w-[130px]" />
          </LocalizedClientLink>
        </div>
        <NavLinks />
        <div className="flex h-full items-center justify-end small:gap-2">
          <NavSessionActions />
        </div>
      </nav>
    </header>
  )
}
