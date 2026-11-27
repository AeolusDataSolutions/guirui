import { brand, fanjingshan, organic } from "@lib/brand"
import { helpNav, learnNav, shopNav } from "@lib/navigation"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Wordmark from "@modules/common/components/wordmark"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export default function Footer() {
  return (
    <footer className="bg-ink text-paper">
      <div className="content-container py-14 small:py-20 grid grid-cols-1 small:grid-cols-12 gap-y-12 small:gap-x-12">
        <div className="small:col-span-5 small:pr-6 flex flex-col gap-6">
          <LocalizedClientLink
            href="/"
            className="inline-flex min-h-11 max-w-full items-center self-start"
            aria-label={`${brand.name} home`}
          >
            <Wordmark inverse className="w-[170px] max-w-full small:w-[208px]" />
          </LocalizedClientLink>
          <p className="text-sm leading-relaxed text-paper/75 max-w-md">
            {brand.position} {brand.farming}
          </p>
          <div className="max-w-md pt-2">
            <Eyebrow className="text-paper/55 mb-3">
              Letters from the mountain
            </Eyebrow>
            <NewsletterForm source="Footer" tone="dark" />
          </div>
        </div>

        <nav
          className="small:col-span-7 small:pl-10 small:border-l border-paper/15 grid grid-cols-2 xsmall:grid-cols-3 gap-x-8 gap-y-10 content-start"
          aria-label="Footer"
        >
          <div className="flex flex-col gap-4">
            <Eyebrow className="text-paper/55 pb-2.5 border-b border-paper/15">
              Shop
            </Eyebrow>
            <ul className="flex flex-col gap-2.5 text-sm text-paper/85">
              {shopNav.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink
                    href={item.href}
                    className="hover:text-matcha-pale transition-colors inline-block py-0.5"
                  >
                    {item.label}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-4">
            <Eyebrow className="text-paper/55 pb-2.5 border-b border-paper/15">
              Learn
            </Eyebrow>
            <ul className="flex flex-col gap-2.5 text-sm text-paper/85">
              {learnNav.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink
                    href={item.href}
                    className="hover:text-matcha-pale transition-colors inline-block py-0.5"
                  >
                    {item.label}
                  </LocalizedClientLink>
                </li>
              ))}
              <li>
                <a
                  href={`mailto:${brand.email}`}
                  className="inline-block max-w-full py-0.5 [overflow-wrap:anywhere] transition-colors hover:text-matcha-pale"
                >
                  {brand.email}
                </a>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-4 col-span-2 xsmall:col-span-1">
            <Eyebrow className="text-paper/55 pb-2.5 border-b border-paper/15">
              Help
            </Eyebrow>
            <ul className="flex flex-col gap-2.5 text-sm text-paper/85">
              {helpNav.map((item) => (
                <li key={item.href}>
                  <LocalizedClientLink
                    href={item.href}
                    className="hover:text-matcha-pale transition-colors inline-block py-0.5"
                  >
                    {item.label}
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>

      <div className="border-t border-paper/15">
        <div className="content-container flex flex-col small:flex-row gap-3 justify-between py-6 font-mono text-[11px] uppercase tracking-[0.12em] text-paper/55">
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
