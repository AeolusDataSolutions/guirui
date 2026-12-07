"use client"

import { useSession } from "@/lib/context/session-context"
import { canSeeCatalog } from "@/lib/util/catalog-access"
import { companyAccess } from "@/lib/util/company-status"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import MobileMenu from "@/modules/layout/components/mobile-menu"
import { useTranslations } from "next-intl"

function useNavLinks() {
  const t = useTranslations("Layout")
  const { customer } = useSession()
  const access = companyAccess(customer)

  if (canSeeCatalog(access)) {
    return [
      { href: "/store", label: t("store") },
      { href: "/guides", label: t("guides") },
    ]
  }
  if (access === "rejected" || access === "suspended") {
    return [
      { href: "/guides", label: t("guides") },
      { href: "/account", label: t("account") },
    ]
  }

  return [
    { href: "/guides", label: t("guides") },
    { href: "/apply", label: t("apply") },
    ...(access === "anonymous" ? [{ href: "/account", label: t("logIn") }] : []),
  ]
}

export function MobileNavLinks() {
  return <MobileMenu links={useNavLinks()} />
}

export default function NavLinks() {
  const links = useNavLinks()

  return (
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
  )
}
