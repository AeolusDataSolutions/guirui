import type { WholesaleGuide } from "@/lib/guides/guides"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"

type SectionLink = {
  id: string
  text: string
}

function DirectoryContent({
  currentSlug,
  sections,
  hasFaq,
  guides,
}: {
  currentSlug: string
  sections: readonly SectionLink[]
  hasFaq: boolean
  guides: readonly WholesaleGuide[]
}) {
  return (
    <div className="flex flex-col gap-6 text-sm">
      {sections.length > 0 || hasFaq ? (
        <div>
          <p className="font-serif text-base text-ink mb-2.5">In this guide</p>
          <ul className="flex flex-col gap-1.5 border-l border-mist pl-3">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="block py-0.5 leading-snug text-ink-soft hover:text-matcha"
                >
                  {section.text}
                </a>
              </li>
            ))}
            {hasFaq ? (
              <li>
                <a
                  href="#guide-faq-heading"
                  className="block py-0.5 leading-snug text-ink-soft hover:text-matcha"
                >
                  Common questions
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      <div className="border-t border-mist pt-5">
        <p className="font-serif text-base text-ink mb-2.5">Wholesale guides</p>
        <ul className="flex flex-col gap-2">
          {guides.map((guide) => {
            const isCurrent = guide.slug === currentSlug
            return (
              <li key={guide.slug}>
                <LocalizedClientLink
                  href={`/guides/${guide.slug}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={
                    isCurrent
                      ? "block border-l-2 border-matcha pl-2.5 py-0.5 font-medium leading-snug text-ink"
                      : "block pl-3 py-0.5 leading-snug text-ink-soft hover:text-ink"
                  }
                >
                  {guide.title}
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="pt-1 text-sm">
        <LocalizedClientLink
          href="/guides"
          className="text-ink underline underline-offset-4 hover:text-matcha"
        >
          All {guides.length} guides
        </LocalizedClientLink>
      </div>
    </div>
  )
}

/** Responsive in-guide table of contents and wholesale guide directory. */
export default function GuideDirectory({
  currentSlug,
  sections,
  hasFaq,
  guides,
}: {
  currentSlug: string
  sections: readonly SectionLink[]
  hasFaq: boolean
  guides: readonly WholesaleGuide[]
}) {
  return (
    <>
      <div className="small:hidden mb-4 border-y border-mist">
        <details className="group py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-base text-ink hover:text-matcha [&::-webkit-details-marker]:hidden">
            <span>Contents &amp; guide directory</span>
            <span
              aria-hidden="true"
              className="text-lg leading-none group-open:rotate-45 motion-safe:transition-transform"
            >
              +
            </span>
          </summary>
          <div className="pt-4 pb-2">
            <DirectoryContent
              currentSlug={currentSlug}
              sections={sections}
              hasFaq={hasFaq}
              guides={guides}
            />
          </div>
        </details>
      </div>

      <nav
        aria-label="Guide directory"
        className="hidden small:block small:sticky small:top-24 small:self-start"
      >
        <DirectoryContent
          currentSlug={currentSlug}
          sections={sections}
          hasFaq={hasFaq}
          guides={guides}
        />
      </nav>
    </>
  )
}
