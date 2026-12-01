import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import MobileMenu from "@/modules/layout/components/mobile-menu"
import NavSessionActions from "@/modules/layout/components/nav-session-actions"
import Wordmark from "@/modules/common/components/wordmark"
import { getTranslations } from "next-intl/server"

export async function NavigationHeader() {
  const t = await getTranslations("Layout")
  const links = [
    { href: "/store", label: t("store") },
    { href: "/apply", label: t("apply") },
  ]

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-mist bg-paper">
      <nav
        aria-label={t("primaryNavigation")}
        className="content-container flex h-full items-center justify-between text-sm small:grid small:grid-cols-[1fr_auto_1fr]"
      >
        <div className="flex h-full items-center gap-1">
          <MobileMenu links={links} />
          <LocalizedClientLink
            href="/"
            aria-label={t("brand")}
            className="inline-flex min-h-11 items-center hover:text-matcha"
          >
            <Wordmark className="block h-auto w-[88px] xsmall:w-28 small:w-[130px]" />
          </LocalizedClientLink>
        </div>
        <ul className="hidden items-center gap-5 small:flex medium:gap-6">
          {links.map(({ href, label }) => (
            <li key={href}>
              <LocalizedClientLink
                href={href}
                className="inline-flex min-h-11 items-center whitespace-nowrap underline-offset-4 hover:text-matcha hover:underline"
              >
                {label}
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
        <div className="flex h-full items-center justify-end small:gap-2">
          <NavSessionActions />
        </div>
      </nav>
    </header>
  )
}
