import type { StoreReview } from "@lib/data/reviews"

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

/** One approved review, with the brand reply underneath when there is one. */
export default function ReviewCard({ review }: ReviewCardProps) {
  return (
    <article
      className="flex max-w-prose flex-col gap-3 py-6"
      data-testid="review-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink">{review.rating} out of 5</p>
        <p className="text-xs text-ink-muted">
          <time dateTime={review.created_at}>
            {formatReviewDate(review.created_at)}
          </time>
        </p>
      </div>
      {review.title && (
        <h3 className="editorial-heading text-storefront-mobile-heading">{review.title}</h3>
      )}
      {review.body && (
        <p className="font-sans text-sm leading-relaxed text-ink-soft whitespace-pre-line">
          {review.body}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-muted">
        <span className="text-ink">{review.display_name}</span>
        {review.verified_purchase && <span>Verified buyer</span>}
      </div>
      {review.reply_body && (
        <div className="border-t border-mist pt-3 flex flex-col gap-1">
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
