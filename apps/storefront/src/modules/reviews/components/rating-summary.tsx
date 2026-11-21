import Link from "next/link"
import { clx } from "@modules/common/components/ui"
import type { ReviewSummary } from "@lib/data/reviews"
import StarRating, { formatRating } from "./star-rating"

type RatingSummaryProps = {
  summary: ReviewSummary
  className?: string
}

/** Compact average under the product title. Renders nothing without reviews. */
export default function RatingSummary({ summary, className }: RatingSummaryProps) {
  if (!summary.count || summary.average === null) {
    return null
  }

  const noun = summary.count === 1 ? "review" : "reviews"

  return (
    <Link
      href="#reviews"
      className={clx(
        "inline-flex items-center gap-3 font-mono text-xs uppercase tracking-label text-ink hover:text-matcha-dark",
        className
      )}
      data-testid="rating-summary"
    >
      <StarRating value={summary.average} size={16} />
      <span>
        {formatRating(summary.average)} · {summary.count} {noun}
      </span>
    </Link>
  )
}
