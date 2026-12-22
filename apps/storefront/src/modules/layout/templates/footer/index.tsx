import { brand, organic } from "@lib/brand"
import { listRegions } from "@lib/data/regions"
import { helpNav, learnNav } from "@lib/navigation"
import { normalizeCountryCode } from "@lib/util/seo"
import { isExternalHref, wholesaleUrl } from "@lib/wholesale-url"
import { EmailLink } from "@modules/common/components/email-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Wordmark from "@modules/common/components/wordmark"
import RegionSwitch from "@modules/layout/components/region-switch"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

const linkClass = "inline-block py-1 underline-offset-4 hover:underline"
const buildFooterGroups = (countryCode: string) => [
  {
    title: "Shop",
    links: [
      { label: "Shop all", href: "/#lineup" },
      { label: "Matcha", href: "/categories/matcha" },
      { label: "Hojicha", href: "/categories/hojicha" },
      { label: "Teaware", href: "/categories/teaware" },
      { label: "Sets", href: "/categories/sets" },
    ],
  },
  { title: "Help", links: [...helpNav, { label: brand.email, href: `mailto:${brand.email}` }] },
  { title: "About", links: learnNav },
  {
    title: "Work with us",
    links: [
      { label: "Wholesale portal", href: wholesaleUrl("/", countryCode) },
      { label: "Apply for wholesale", href: wholesaleUrl("/apply", countryCode) },
      { label: "Partner with us", href: "/partners" },
      { label: "Ambassadors", href: "/ambassadors" },
    ],
  },
]

/** US first, then the rest by name. */
async function getRegionOptions() {
  const regions = await listRegions().catch(() => null)

  return (regions ?? [])
    .flatMap((region) =>
      (region.countries ?? []).map((country) => ({
        code: country.iso_2 ?? "",
        label: country.display_name ?? country.iso_2?.toUpperCase() ?? "",
        currency: region.currency_code.toUpperCase(),
      }))
    )
    .filter(({ code }) => code)
    .sort((a, b) =>
      a.code === "us" ? -1 : b.code === "us" ? 1 : a.label.localeCompare(b.label)
    )
}

export default async function Footer({ countryCode }: { countryCode?: string } = {}) {
  const regionOptions = await getRegionOptions()
  const groups = buildFooterGroups(normalizeCountryCode(countryCode))

  return (
    <footer className="inverse-surface bg-footer text-paper">
      <div className="content-container flex flex-col gap-12 py-16 small:gap-16 small:py-24">
        <section className="w-full max-w-[480px]" aria-labelledby="footer-newsletter">
          <h2 id="footer-newsletter" className="mb-4 font-serif text-storefront-mobile-heading tracking-[-0.02em]">
            Letters from the mountain
          </h2>
          <NewsletterForm source="Footer" tone="dark" />
        </section>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-4 gap-y-8 small:grid-cols-4 small:gap-x-6"
        >
          {groups.map(({ title, links }) => (
            <div key={title}>
              <h2 className="mb-2 text-sm font-medium">{title}</h2>
              <ul className="text-storefront-small text-paper/85">
                {links.map(({ href, label }) => (
                  <li key={href}>
                    {href.startsWith("mailto:") ? (
                      <EmailLink
                        email={href.slice("mailto:".length)}
                        label={label}
                        className={`${linkClass} [overflow-wrap:anywhere]`}
                      />
                    ) : isExternalHref(href) ? (
                      <a href={href} className={`${linkClass} [overflow-wrap:anywhere]`}>
                        {label}
                      </a>
                    ) : (
                      <LocalizedClientLink href={href} className={linkClass}>
                        {label}
                      </LocalizedClientLink>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-paper/20">
        <div className="content-container flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5 text-xs text-paper/75">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <LocalizedClientLink
              href="/"
              className="inline-flex min-h-11 items-center"
              aria-label={`${brand.name} home`}
            >
              <Wordmark inverse className="w-[104px]" />
            </LocalizedClientLink>
            {/* Kept to the left: the free shipping message covers the right corner. */}
            <RegionSwitch options={regionOptions} />
          </div>
          {organic.certified && organic.certifier && (
            <span>
              Certified organic by {organic.certifier}
              {organic.certificateId ? ` · ${organic.certificateId}` : ""}
            </span>
          )}
          <span>© {new Date().getFullYear()} {brand.name}. All rights reserved.</span>
        </div>
      </div>
    </footer>
  )
}
