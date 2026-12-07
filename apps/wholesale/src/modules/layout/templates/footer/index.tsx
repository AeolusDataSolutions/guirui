import { getRetailLinks } from "@/lib/util/retail-links"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import Wordmark from "@/modules/common/components/wordmark"
import { getTranslations } from "next-intl/server"

const wholesaleLinks = [
  { key: "store", href: "/store" },
  { key: "guides", href: "/guides" },
  { key: "apply", href: "/apply" },
  { key: "account", href: "/account" },
] as const
const policyLinks = ["shipping", "returns", "privacy", "terms"] as const

export default async function Footer({ countryCode }: { countryCode?: string } = {}) {
  const t = await getTranslations("Layout")
  const retailLinks = getRetailLinks(countryCode)

  return (
    <footer className="inverse-surface bg-footer text-paper">
      <div className="content-container grid grid-cols-1 gap-10 py-12 small:grid-cols-12 small:gap-12 small:py-16">
        <div className="flex flex-col gap-4 small:col-span-5">
          <LocalizedClientLink
            href="/"
            aria-label={t("brand")}
            className="inline-flex min-h-11 w-fit items-center"
          >
            <Wordmark className="block h-auto w-[130px]" />
          </LocalizedClientLink>
          <p className="max-w-prose text-storefront-small">
            {t("footerDescription")}
          </p>
        </div>
        <nav
          aria-label={t("footerNavigation")}
          className="grid grid-cols-2 gap-8 small:col-span-7 small:grid-cols-3"
        >
          <div className="space-y-3">
            <h2 className="font-sans text-storefront-small font-medium text-paper/80">{t("wholesale")}</h2>
            <ul className="space-y-2 text-sm">
              {wholesaleLinks.map(({ key, href }) => (
                <li key={key}>
                  <LocalizedClientLink
                    href={href}
                    className="underline-offset-4 hover:underline"
                  >
                    {t(key)}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="font-sans text-storefront-small font-medium text-paper/80">{t("help")}</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <a href={retailLinks.home} className="underline-offset-4 hover:underline">
                  {t("retailSite")}
                </a>
              </li>
              <li>
                <a
                  href={retailLinks.contact}
                  className="underline-offset-4 hover:underline"
                >
                  {t("contact")}
                </a>
              </li>
              <li>
                <a href={retailLinks.faq} className="underline-offset-4 hover:underline">
                  {t("faq")}
                </a>
              </li>
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="font-sans text-storefront-small font-medium text-paper/80">{t("policies")}</h2>
            <ul className="space-y-2 text-sm">
              {policyLinks.map((key) => (
                <li key={key}>
                  <a href={retailLinks[key]} className="underline-offset-4 hover:underline">
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
      <div className="border-t-rule border-paper/20">
        <div className="content-container flex flex-wrap justify-between gap-3 py-6 text-xs text-paper/80">
          <span>{t("origin")}</span>
          <span>{t("copyright", { year: new Date().getFullYear() })}</span>
        </div>
      </div>
    </footer>
  )
}
