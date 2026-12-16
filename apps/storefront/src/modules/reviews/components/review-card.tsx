import type { StoreReview } from "@lib/data/reviews"
import StarRating from "./star-rating"

type ReviewCardProps = {
  review: StoreReview
}

export const formatReviewDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })

const VerifiedBuyerMark = () => (
  <span
    className="inline-flex items-center gap-1.5 rounded-full border border-matcha/25 bg-matcha/5 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-matcha"
    data-testid="verified-buyer-badge"
  >
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M8 1.25l1.75 1.15 2.08-.18.82 1.92 1.75 1.15-.38 2.05.38 2.05-1.75 1.15-.82 1.92-2.08-.18L8 14.75l-1.75-1.15-2.08.18-.82-1.92-1.75-1.15.38-2.05-.38-2.05 1.75-1.15.82-1.92 2.08.18L8 1.25z"
        className="fill-matcha"
      />
      <path
        d="M5.4 8.15l1.7 1.7 3.5-3.7"
        stroke="#F8F1EC"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <span>Verified buyer</span>
  </span>
)

/** One approved review, with the brand reply underneath when there is one. */
export default function ReviewCard({ review }: ReviewCardProps) {
  return (
    <article
      className="flex flex-col gap-3.5 py-7"
      data-testid="review-card"
    >
      <div className="flex items-center justify-between gap-4">
        <StarRating value={review.rating} size={15} />
        <p className="text-xs text-ink-muted tabular-nums">
          <time dateTime={review.created_at}>
            {formatReviewDate(review.created_at)}
          </time>
        </p>
      </div>

      {review.title && (
        <h3 className="font-serif text-lg small:text-xl leading-snug text-ink">
          {review.title}
        </h3>
      )}

      {review.body && (
        <p className="max-w-prose font-sans text-sm leading-relaxed text-ink-soft whitespace-pre-line">
          {review.body}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
        <span className="font-medium text-ink">{review.display_name}</span>
        {review.verified_purchase && <VerifiedBuyerMark />}
      </div>

      {review.reply_body && (
        <div className="mt-2 max-w-prose border-l-2 border-matcha/40 pl-4 flex flex-col gap-1">
          <p className="text-xs text-ink-muted">
            Reply from Guirui
            {review.replied_at && (
              <>
                {" · "}
                <time dateTime={review.replied_at}>
                  {formatReviewDate(review.replied_at)}
                </time>
              </>
            )}
          </p>
          <p className="font-sans text-sm leading-relaxed text-ink-soft whitespace-pre-line">
            {review.reply_body}
          </p>
        </div>
      )}
    </article>
  )
}
