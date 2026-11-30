import { brand, fanjingshan, organic } from "@lib/brand"
import { helpNav, learnNav, shopNav } from "@lib/navigation"
import { isExternalHref, wholesaleUrl } from "@lib/wholesale-url"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Wordmark from "@modules/common/components/wordmark"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

const linkClass = "inline-block py-1 underline-offset-4 hover:underline"
const groups = [
  { title: "Shop", links: [{ label: "Shop all", href: "/store" }, ...shopNav] },
  { title: "Help", links: [...helpNav, { label: brand.email, href: `mailto:${brand.email}` }] },
  { title: "About", links: learnNav.filter(({ href }) => href !== "/cafes") },
  {
    title: "Wholesale",
    links: [
      { label: "For cafés", href: "/cafes" },
      { label: "Wholesale site", href: wholesaleUrl("/") },
      { label: "Wholesale store", href: wholesaleUrl("/store") },
      { label: "Open a wholesale account", href: wholesaleUrl("/apply") },
    ],
  },
]

export default function Footer() {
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
                    {isExternalHref(href) || href.startsWith("mailto:") ? (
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
          <LocalizedClientLink
            href="/"
            className="inline-flex min-h-11 items-center"
            aria-label={`${brand.name} home`}
          >
            <Wordmark inverse className="w-[104px]" />
          </LocalizedClientLink>
          <span>
            Grown on {fanjingshan.name}, {fanjingshan.province} · {fanjingshan.heritageLine}
          </span>
          {organic.certified && organic.certifier && (
            <span>
              Certified organic by {organic.certifier}
              {organic.certificateId ? ` · ${organic.certificateId}` : ""}
            </span>
          )}
          <span>© {new Date().getFullYear()} {brand.legalName}</span>
        </div>
      </div>
    </footer>
  )
}
