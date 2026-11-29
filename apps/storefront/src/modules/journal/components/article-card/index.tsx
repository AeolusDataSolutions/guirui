import Image from "next/image"

import type { JournalArticle } from "@lib/journal/articles"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Ruled card linking to a journal article. */
export default function ArticleCard({
  article,
  headingLevel = 2,
}: {
  article: JournalArticle
  headingLevel?: 2 | 3
}) {
  const Heading = `h${headingLevel}` as const
  return (
    <LocalizedClientLink
      href={`/journal/${article.slug}`}
      className="group flex h-full flex-col border border-mist bg-paper-light"
    >
      <div className="relative aspect-[3/2] w-full border-b border-mist">
        <Image
          src={article.hero.src}
          alt={article.hero.alt}
          fill
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className="label-eyebrow">{article.eyebrow}</span>
        <Heading className="editorial-heading text-2xl group-hover:underline group-hover:underline-offset-4">
          {article.title}
        </Heading>
        <p className="text-sm leading-relaxed text-ink-soft">{article.dek}</p>
      </div>
    </LocalizedClientLink>
  )
}
