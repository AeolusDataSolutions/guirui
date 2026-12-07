import type { ArticleBlock } from "./types"

export type ArticleHeading = {
  id: string
  text: string
  blockIndex: number
}

/** Converts a heading string into a URL-safe kebab-case anchor id. */
export function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base || "section"
}

/** Extracts all h2 headings from article blocks with unique anchor ids. */
export function extractArticleHeadings(
  blocks: readonly ArticleBlock[]
): ArticleHeading[] {
  const counts = new Map<string, number>()
  const headings: ArticleHeading[] = []

  blocks.forEach((block, blockIndex) => {
    if (block.type !== "h2") return
    const base = slugifyHeading(block.text)
    const seen = (counts.get(base) ?? 0) + 1
    counts.set(base, seen)
    const id = seen === 1 ? base : `${base}-${seen}`
    headings.push({ id, text: block.text, blockIndex })
  })

  return headings
}
