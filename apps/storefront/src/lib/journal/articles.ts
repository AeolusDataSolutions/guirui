import { BOTANY_ARTICLES } from "./posts/botany.ts"
import { BREWING_ARTICLES } from "./posts/brewing.ts"
import { BUYING_ARTICLES } from "./posts/buying.ts"
import { CHASEN_ARTICLES } from "./posts/chasen.ts"
import { CHAWAN_ARTICLES } from "./posts/chawan.ts"
import { CRAFT_ARTICLES } from "./posts/craft.ts"
import { HISTORY_ARTICLES } from "./posts/history.ts"
import type { JournalArticle } from "./types.ts"

export * from "./types.ts"

/** All published journal articles sorted newest first. */
export const JOURNAL_ARTICLES: JournalArticle[] = [
  ...HISTORY_ARTICLES,
  ...BOTANY_ARTICLES,
  ...CRAFT_ARTICLES,
  ...CHAWAN_ARTICLES,
  ...CHASEN_ARTICLES,
  ...BREWING_ARTICLES,
  ...BUYING_ARTICLES,
].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))

export function getArticle(slug: string): JournalArticle | undefined {
  return JOURNAL_ARTICLES.find((a) => a.slug === slug)
}

/** All previously planned topics are now published in JOURNAL_ARTICLES. */
export const UPCOMING: { title: string; blurb: string }[] = []
