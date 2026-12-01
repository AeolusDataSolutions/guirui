import { isSampleProduct } from "./wholesale-samples"

export type RangeProduct = {
  title?: string | null
  handle?: string | null
  subtitle?: string | null
  description?: string | null
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
}

export type RangeItem = {
  title: string
  handle: string
  use: string | null
  summary: string | null
  image: string | null
}

/** The first sentence of a description's first paragraph. */
export const firstSentence = (description?: string | null): string | null => {
  const paragraph = description?.trim().split(/\n/)[0]?.trim()
  if (!paragraph) {
    return null
  }
  return paragraph.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? paragraph
}

/**
 * The public overview of the wholesale range. It lists fields one by one so a
 * new product field never becomes public by accident. Samples aren't a tea of
 * their own, so they are left out.
 */
export const toRange = (products: readonly RangeProduct[]): RangeItem[] =>
  products
    .filter((product) => !isSampleProduct(product))
    .flatMap(({ title, handle, subtitle, description, thumbnail }) =>
      title && handle
        ? [
            {
              title,
              handle,
              use: subtitle?.trim() || null,
              summary: firstSentence(description),
              image: thumbnail || null,
            },
          ]
        : [],
    )
    .sort((a, b) => a.title.localeCompare(b.title, "en"))
