import Image from "next/image"

import { extractArticleHeadings } from "@lib/journal/headings"
import type { ArticleBlock } from "@lib/journal/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

function Block({
  block,
  headingId,
}: {
  block: ArticleBlock
  headingId?: string
}) {
  switch (block.type) {
    case "h2":
      return (
        <h2 id={headingId} className="editorial-heading pt-6 scroll-mt-24">
          {block.text}
        </h2>
      )
    case "h3":
      return (
        <h3 className="font-serif text-storefront-card-lg text-ink pt-2">
          {block.text}
        </h3>
      )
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
    case "callout":
      return (
        <aside
          aria-label={block.title}
          className="border-l-2 border-ink bg-paper-deep px-5 py-4"
        >
          <p className="font-serif text-storefront-card text-ink mb-1">
            {block.title}
          </p>
          <p className="text-sm leading-relaxed text-ink-soft">{block.text}</p>
        </aside>
      )
    case "table":
      return (
        <div className="overflow-x-auto my-2">
          <table className="w-full border-collapse text-sm text-ink">
            {block.caption ? (
              <caption className="sr-only">{block.caption}</caption>
            ) : null}
            <thead>
              <tr className="border-b-[1.5px] border-ink text-left">
                {block.headers.map((header) => (
                  <th
                    key={header}
                    scope="col"
                    className="label-eyebrow py-2.5 pr-4 font-normal"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr
                  key={`${row[0] ?? "row"}-${rowIndex}`}
                  className="border-b-[1.5px] border-ink/20"
                >
                  {row.map((cell, cellIndex) =>
                    cellIndex === 0 ? (
                      <th
                        key={`${cell}-${cellIndex}`}
                        scope="row"
                        className="py-3 pr-4 font-normal text-left text-ink"
                      >
                        {cell}
                      </th>
                    ) : (
                      <td
                        key={`${cell}-${cellIndex}`}
                        className="py-3 pr-4 text-ink-soft"
                      >
                        {cell}
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case "image":
      return (
        <figure className="flex flex-col gap-2">
          <div className="relative aspect-[3/2] w-full bg-paper-deep">
            <Image
              src={block.src}
              alt={block.alt}
              fill
              sizes="(min-width: 1024px) 672px, 100vw"
              className="object-cover"
            />
          </div>
          {block.caption ? (
            <figcaption className="label-eyebrow">{block.caption}</figcaption>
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

/** Renders article blocks in a readable column with anchor ids on h2 headings. */
export default function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  const headingByIndex = new Map(
    extractArticleHeadings(blocks).map((h) => [h.blockIndex, h.id])
  )

  return (
    <div className="flex max-w-prose flex-col gap-6">
      {blocks.map((block, i) => (
        <Block key={i} block={block} headingId={headingByIndex.get(i)} />
      ))}
    </div>
  )
}
