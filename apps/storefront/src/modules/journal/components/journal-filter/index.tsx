"use client"

import { useState } from "react"

import {
  JOURNAL_CATEGORY_LABELS,
  JOURNAL_CATEGORY_ORDER,
  type JournalSummary,
  type JournalCategory,
} from "@lib/journal/types"
import AiImageCaption from "@modules/common/components/ai-image-caption"
import ArticleCard from "@modules/journal/components/article-card"

type Filter = "all" | JournalCategory

/** Category filter chips and responsive grid of journal articles. */
export default function JournalFilter({
  articles,
}: {
  articles: readonly JournalSummary[]
}) {
  const [active, setActive] = useState<Filter>("all")

  const chips: { value: Filter; label: string }[] = [
    { value: "all", label: `All (${articles.length})` },
    ...JOURNAL_CATEGORY_ORDER.flatMap((category) => {
      const count = articles.filter((a) => a.category === category).length
      if (count === 0) return []
      return [{ value: category, label: `${JOURNAL_CATEGORY_LABELS[category]} (${count})` }]
    }),
  ]

  const visible =
    active === "all"
      ? articles
      : articles.filter((a) => a.category === active)

  return (
    <div className="flex flex-col gap-8">
      <div
        role="group"
        aria-label="Filter journal articles"
        className="flex flex-wrap gap-2"
      >
        {chips.map(({ value, label }) => {
          const pressed = value === active
          return (
            <button
              key={value}
              type="button"
              aria-pressed={pressed}
              onClick={() => setActive(value)}
              className={`min-h-11 px-3 text-storefront-small motion-safe:transition-colors ${
                pressed
                  ? "bg-paper-deep text-ink underline underline-offset-4"
                  : "text-ink-muted hover:bg-paper-deep hover:text-ink"
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
      <ul className="grid gap-x-6 gap-y-12 small:grid-cols-3">
        {visible.map((article, index) => (
          <li key={article.slug}>
            <ArticleCard article={article} priority={index === 0} />
          </li>
        ))}
      </ul>
      <AiImageCaption className="mt-2" />
    </div>
  )
}
