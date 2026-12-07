import type { GuideBlock } from "./guides"

export type GuideHeading = {
  id: string
  text: string
  blockIndex: number
}

/** Converts a heading string into a URL-safe kebab-case anchor id. */
export function slugifyGuideHeading(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base || "section"
}

/** Extracts all h2 headings from wholesale guide blocks with unique anchor ids. */
export function extractGuideHeadings(
  blocks: readonly GuideBlock[]
): GuideHeading[] {
  const counts = new Map<string, number>()
  const headings: GuideHeading[] = []

  blocks.forEach((block, blockIndex) => {
    if (block.type !== "h2") return
    const base = slugifyGuideHeading(block.text)
    const seen = (counts.get(base) ?? 0) + 1
    counts.set(base, seen)
    const id = seen === 1 ? base : `${base}-${seen}`
    headings.push({ id, text: block.text, blockIndex })
  })

  return headings
}
