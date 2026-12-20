export type JournalCategory =
  | "history"
  | "botany"
  | "craft"
  | "chawan"
  | "chasen"
  | "brewing"
  | "buying"

export const JOURNAL_CATEGORY_ORDER: readonly JournalCategory[] = [
  "history",
  "botany",
  "craft",
  "chawan",
  "chasen",
  "brewing",
  "buying",
]

export const JOURNAL_CATEGORY_LABELS: Readonly<Record<JournalCategory, string>> = {
  history: "History & Origins",
  botany: "Tea Botany & Cultivars",
  craft: "Leaf to Matcha",
  chawan: "Chawan & Bowls",
  chasen: "Chasen & Tools",
  brewing: "Brewing & Troubleshooting",
  buying: "Buying, Storage & Myths",
}

export type ArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "list"; items: string[] }
  | { type: "callout"; title: string; text: string }
  | { type: "table"; caption?: string; headers: string[]; rows: string[][] }
  | { type: "image"; src: string; alt: string; caption?: string }
  | { type: "cta"; href: string; label: string }

export type ArticleFaq = {
  q: string
  a: string
}

export type JournalSummary = Pick<JournalArticle, "slug" | "title" | "dek" | "hero" | "category">

export type JournalArticle = {
  slug: string
  title: string
  category: JournalCategory
  eyebrow: string
  dek: string
  metaTitle: string
  metaDescription: string
  /** YYYY-MM-DD */
  publishedAt: string
  updatedAt?: string
  readMinutes: number
  hero: { src: string; alt: string }
  blocks: ArticleBlock[]
  faq?: ArticleFaq[]
  relatedSlugs: string[]
}
