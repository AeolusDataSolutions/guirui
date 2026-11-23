import Image from "next/image"

import type { ArticleBlock } from "@lib/journal/articles"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

function Block({ block }: { block: ArticleBlock }) {
  switch (block.type) {
    case "h2":
      return <h2 className="display text-2xl small:text-3xl pt-4">{block.text}</h2>
    case "p":
      return <p className="leading-relaxed text-ink-soft">{block.text}</p>
    case "list":
      return (
        <ul className="list-disc pl-6 flex flex-col gap-2 leading-relaxed text-ink-soft">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )
    case "image":
      return (
        <figure className="flex flex-col gap-2">
          <div className="relative aspect-[3/2] w-full border-rule border-ink">
            <Image
              src={block.src}
              alt={block.alt}
              fill
              sizes="(min-width: 1024px) 672px, 100vw"
              className="object-cover"
            />
          </div>
          {block.caption ? (
            <figcaption className="text-sm text-ink-muted">{block.caption}</figcaption>
          ) : null}
        </figure>
      )
    case "cta":
      return (
        <div>
          <LocalizedClientLink href={block.href} className="btn-ink">
            {block.label}
            <span aria-hidden="true"> &rarr;</span>
          </LocalizedClientLink>
        </div>
      )
  }
}

/** Renders article blocks in a readable column. */
export default function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      {blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </div>
  )
}
