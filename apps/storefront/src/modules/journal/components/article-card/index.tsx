import ResponsiveImage from "@modules/editorial/responsive-image"

import type { JournalSummary } from "@lib/journal/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Image card linking to a journal article. */
export default function ArticleCard({
  article,
  headingLevel = 2,
  priority = false,
}: {
  article: JournalSummary
  headingLevel?: 2 | 3
  priority?: boolean
}) {
  const Heading = `h${headingLevel}` as const
  return (
    <LocalizedClientLink
      href={`/journal/${article.slug}`}
      className="group flex h-full flex-col"
    >
      <div className="relative aspect-[3/2] w-full bg-paper-deep">
        <ResponsiveImage
          src={article.hero.src}
          mobileSrc={article.hero.src.replace("/journal/", "/journal/cards/").replace(".webp", ".avif")}
          alt={article.hero.alt}
          priority={priority}
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-4">
        <Heading className="editorial-heading group-hover:underline group-hover:underline-offset-4 text-storefront-mobile-heading">
          {article.title}
        </Heading>
        <p className="text-sm leading-relaxed text-ink-soft">{article.dek}</p>
      </div>
    </LocalizedClientLink>
  )
}
