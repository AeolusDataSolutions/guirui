import { brand, fanjingshan, organic } from "@lib/brand"
import { helpNav, learnNav, shopNav } from "@lib/navigation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export default function Footer() {
  return (
    <footer className="bg-ink text-paper">
      <div className="content-container grid grid-cols-1 small:grid-cols-12 border-x-rule border-paper/20">
        <div className="small:col-span-5 py-12 small:pr-12 small:border-r-[1.5px] border-paper/20 flex flex-col gap-6">
          <LocalizedClientLink href="/" className="display text-6xl">
            {brand.wordmark}
          </LocalizedClientLink>
          <p className="text-sm leading-relaxed text-paper/80 max-w-md">
            {brand.position} {brand.farming}
          </p>
          <div className="max-w-md">
            <Eyebrow className="text-paper/60 mb-3">Letters from the mountain</Eyebrow>
            <NewsletterForm source="Footer" tone="dark" />
          </div>
        </div>

        <nav
          className="small:col-span-7 grid grid-cols-2 small:grid-cols-3 gap-8 py-12 small:pl-12"
          aria-label="Footer"
        >
          <div className="flex flex-col gap-3">
            <Eyebrow className="text-paper/60">Shop</Eyebrow>
            <ul className="flex flex-col gap-2 text-sm">
              {shopNav.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink href={item.href} className="hover:text-matcha-pale">
                    {item.label}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <Eyebrow className="text-paper/60">Learn</Eyebrow>
            <ul className="flex flex-col gap-2 text-sm">
              {learnNav.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink href={item.href} className="hover:text-matcha-pale">
                    {item.label}
                  </LocalizedClientLink>
                </li>
              ))}
              <li>
                <a href={`mailto:${brand.email}`} className="hover:text-matcha-pale">
                  {brand.email}
                </a>
              </li>
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <Eyebrow className="text-paper/60">Help</Eyebrow>
            <ul className="flex flex-col gap-2 text-sm">
              {helpNav.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink href={item.href} className="hover:text-matcha-pale">
                    {item.label}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>

      <div className="border-t-rule border-paper/20">
        <div className="content-container flex flex-col small:flex-row gap-3 justify-between py-6 font-mono text-[11px] uppercase tracking-label text-paper/60">
          <span>
            Grown on {fanjingshan.name}, {fanjingshan.province} ·{" "}
            {fanjingshan.heritageLine}
          </span>
          {organic.certified && organic.certifier && (
            <span>
              Certified organic by {organic.certifier}
              {organic.certificateId ? ` · ${organic.certificateId}` : ""}
            </span>
          )}
          <span>
            © {new Date().getFullYear()} {brand.legalName}
          </span>
        </div>
      </div>
    </footer>
  )
}
