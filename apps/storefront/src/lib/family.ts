/**
 * Content for the /family page. Every value here must come from the family, in
 * writing, with permission to publish. Leave a field `null` (or the list empty)
 * until it is confirmed: the page only renders sections that have real content,
 * and the page stays hidden from visitors, search engines and the sitemap until
 * the minimum set below is filled. See docs/marketing/meet-the-family.md.
 */

export type FamilyMember = {
  /** Name exactly as the person wants it shown. */
  name: string
  /** What they do in the garden, in plain words. */
  role: string
}

export type FamilyQuote = {
  /** The person's own words. Only set this if they actually said it. */
  text: string
  name: string
  role: string
}

export type FamilyPhoto = {
  src: string
  alt: string
}

export type FamilyContent = {
  /** e.g. "The Wang family". */
  familyName: string | null
  /** A few sentences on how the family came to grow tea here. */
  story: string | null
  members: readonly FamilyMember[]
  quote: FamilyQuote | null
  /** One real, specific thing the family cares about in the work. */
  gardenDetail: string | null
  /** The family's own reason for selling matcha abroad. */
  whySelling: string | null
  /** A real photo of the family. Falls back to the garden photo when null. */
  groupPhoto: FamilyPhoto | null
}

export const family: FamilyContent = {
  familyName: null,
  story: null,
  members: [],
  quote: null,
  gardenDetail: null,
  whySelling: null,
  groupPhoto: null,
}

/**
 * The page goes live only when we can say who the family is and have a story
 * in their words. Everything else is optional and hidden while empty.
 */
export const isFamilyPageReady = (content: FamilyContent): boolean =>
  Boolean(content.familyName && content.story && content.members.length > 0)
