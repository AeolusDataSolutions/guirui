import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import NavSessionActions from "@/modules/layout/components/nav-session-actions"
import { getTranslations } from "next-intl/server"

export async function NavigationHeader() {
  const t = await getTranslations("Layout")

  return (
    <div className="sticky top-0 z-50 border-b-rule border-ink bg-paper">
      <header className="content-container flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
        <LocalizedClientLink
          href="/"
          aria-label={t("brand")}
          className="display text-3xl hover:text-matcha-dark"
        >
          {t("wordmark")}
        </LocalizedClientLink>
        <nav
          aria-label={t("primaryNavigation")}
          className="flex items-center gap-4 font-mono text-xs uppercase tracking-label sm:gap-6"
        >
          <LocalizedClientLink href="/store" className="hover:text-matcha-dark">
            {t("store")}
          </LocalizedClientLink>
          <LocalizedClientLink href="/apply" className="hover:text-matcha-dark">
            {t("apply")}
          </LocalizedClientLink>
        </nav>
        <div className="flex items-center gap-1">
          <NavSessionActions />
        </div>
      </header>
    </div>
  )
}
