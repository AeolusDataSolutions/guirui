import { retailLinks } from "@/lib/util/retail-links"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"

const wholesaleLinks = [
  { key: "store", href: "/store" },
  { key: "apply", href: "/apply" },
  { key: "account", href: "/account" },
] as const
const policyLinks = ["shipping", "returns", "privacy", "terms"] as const

export default async function Footer() {
  const t = await getTranslations("Layout")

  return (
    <footer className="bg-ink text-paper">
      <div className="content-container grid grid-cols-1 border-x-rule border-paper/20 small:grid-cols-12">
        <div className="flex flex-col gap-6 py-12 small:col-span-5 small:border-r-rule small:border-paper/20 small:pr-12">
          <LocalizedClientLink
            href="/"
            aria-label={t("brand")}
            className="display text-6xl"
          >
            {t("wordmark")}
          </LocalizedClientLink>
          <p className="max-w-md text-sm leading-relaxed text-paper/80">
            {t("footerDescription")}
          </p>
        </div>
        <nav
          aria-label={t("footerNavigation")}
          className="grid grid-cols-2 gap-8 pb-12 small:col-span-7 small:grid-cols-3 small:py-12 small:pl-12"
        >
          <div className="space-y-3">
            <h2 className="label-eyebrow text-paper/70">{t("wholesale")}</h2>
            <ul className="space-y-2 text-sm">
              {wholesaleLinks.map(({ key, href }) => (
                <li key={key}>
                  <LocalizedClientLink
                    href={href}
                    className="hover:text-matcha-pale"
                  >
                    {t(key)}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="label-eyebrow text-paper/70">{t("help")}</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <a href={retailLinks.home} className="hover:text-matcha-pale">
                  {t("retailSite")}
                </a>
              </li>
              <li>
                <a
                  href={retailLinks.contact}
                  className="hover:text-matcha-pale"
                >
                  {t("contact")}
                </a>
              </li>
              <li>
                <a href={retailLinks.faq} className="hover:text-matcha-pale">
                  {t("faq")}
                </a>
              </li>
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="label-eyebrow text-paper/70">{t("policies")}</h2>
            <ul className="space-y-2 text-sm">
              {policyLinks.map((key) => (
                <li key={key}>
                  <a href={retailLinks[key]} className="hover:text-matcha-pale">
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
      <div className="border-t-rule border-paper/20">
        <div className="content-container flex flex-wrap justify-between gap-3 py-6 font-mono text-[11px] uppercase tracking-label text-paper/70">
          <span>{t("origin")}</span>
          <span>{t("copyright", { year: new Date().getFullYear() })}</span>
        </div>
      </div>
    </footer>
  )
}
