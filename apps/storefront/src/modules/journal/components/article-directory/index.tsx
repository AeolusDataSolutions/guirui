import {
  JOURNAL_CATEGORY_LABELS,
  JOURNAL_CATEGORY_ORDER,
  type JournalArticle,
  type JournalCategory,
} from "@lib/journal/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

type SectionLink = {
  id: string
  text: string
}

function DirectoryContent({
  currentSlug,
  currentCategory,
  sections,
  hasFaq,
  articles,
}: {
  currentSlug: string
  currentCategory: JournalCategory
  sections: readonly SectionLink[]
  hasFaq: boolean
  articles: readonly JournalArticle[]
}) {
  const groups = JOURNAL_CATEGORY_ORDER.map((category) => ({
    category,
    label: JOURNAL_CATEGORY_LABELS[category],
    items: articles.filter((a) => a.category === category),
  })).filter((g) => g.items.length > 0)

  return (
    <div className="flex flex-col gap-6 text-sm">
      {sections.length > 0 || hasFaq ? (
        <div>
          <p className="font-serif text-base text-ink mb-2.5">In this article</p>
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
                  href="#article-faq-heading"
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
        <p className="font-serif text-base text-ink mb-2.5">Journal directory</p>
        <div className="flex flex-col divide-y divide-mist border-y border-mist">
          {groups.map((group) => (
            <details
              key={group.category}
              open={group.category === currentCategory}
              className="group py-2.5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-ink hover:text-matcha [&::-webkit-details-marker]:hidden">
                <span className="font-medium leading-snug">{group.label}</span>
                <span className="text-xs text-ink-muted tabular-nums">
                  {group.items.length}
                </span>
              </summary>
              <ul className="mt-2 flex flex-col gap-1.5">
                {group.items.map((item) => {
                  const isCurrent = item.slug === currentSlug
                  return (
                    <li key={item.slug}>
                      <LocalizedClientLink
                        href={`/journal/${item.slug}`}
                        aria-current={isCurrent ? "page" : undefined}
                        className={
                          isCurrent
                            ? "block border-l-2 border-matcha pl-2.5 py-0.5 font-medium leading-snug text-ink"
                            : "block pl-3 py-0.5 leading-snug text-ink-soft hover:text-ink"
                        }
                      >
                        {item.title}
                      </LocalizedClientLink>
                    </li>
                  )
                })}
              </ul>
            </details>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 pt-1 text-storefront-small">
        <LocalizedClientLink
          href="/journal"
          className="text-ink underline underline-offset-4 hover:text-matcha"
        >
          All {articles.length} articles
        </LocalizedClientLink>
        <LocalizedClientLink
          href="/glossary"
          className="text-ink-soft underline underline-offset-4 hover:text-matcha"
        >
          Tea glossary
        </LocalizedClientLink>
      </div>
    </div>
  )
}

/** Responsive in-article table of contents and full journal directory. */
export default function ArticleDirectory({
  currentSlug,
  currentCategory,
  sections,
  hasFaq,
  articles,
}: {
  currentSlug: string
  currentCategory: JournalCategory
  sections: readonly SectionLink[]
  hasFaq: boolean
  articles: readonly JournalArticle[]
}) {
  return (
    <>
      <div className="small:hidden mb-4 border-y border-mist">
        <details className="group py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-serif text-base text-ink hover:text-matcha [&::-webkit-details-marker]:hidden">
            <span>Contents &amp; article directory</span>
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
              currentCategory={currentCategory}
              sections={sections}
              hasFaq={hasFaq}
              articles={articles}
            />
          </div>
        </details>
      </div>

      <nav
        aria-label="Article directory"
        className="hidden small:block small:sticky small:top-24 small:self-start"
      >
        <DirectoryContent
          currentSlug={currentSlug}
          currentCategory={currentCategory}
          sections={sections}
          hasFaq={hasFaq}
          articles={articles}
        />
      </nav>
    </>
  )
}
