"use client"

import { useState, useTransition } from "react"
import {
  listProductReviews,
  type ReviewOrder,
  type ReviewPage,
  type ReviewSummary,
  type StoreReview,
} from "@lib/data/reviews"
import { clx } from "@modules/common/components/ui"
import ReviewCard from "./review-card"
import { formatRating } from "./star-rating"

const PAGE_SIZE = 10

const SORT_OPTIONS: { value: ReviewOrder; label: string }[] = [
  { value: "-created_at", label: "Newest" },
  { value: "created_at", label: "Oldest" },
  { value: "-rating", label: "Highest rated" },
  { value: "rating", label: "Lowest rated" },
]

type ProductReviewsProps = {
  productId: string
  initial: ReviewPage
}

export default function ProductReviews({
  productId,
  initial,
}: ProductReviewsProps) {
  const [reviews, setReviews] = useState<StoreReview[]>(initial.reviews)
  const [order, setOrder] = useState<ReviewOrder>("-created_at")
  const [pending, startTransition] = useTransition()
  const summary: ReviewSummary = initial.summary
  const total = initial.count

  const changeOrder = (next: ReviewOrder) => {
    setOrder(next)
    startTransition(async () => {
      const page = await listProductReviews(productId, {
        limit: PAGE_SIZE,
        offset: 0,
        order: next,
      })
      setReviews(page.reviews)
    })
  }

  const loadMore = () => {
    startTransition(async () => {
      const page = await listProductReviews(productId, {
        limit: PAGE_SIZE,
        offset: reviews.length,
        order,
      })
      if (page.reviews.length === 0) return
      setReviews((current) => [...current, ...page.reviews])
    })
  }

  const hasMore = reviews.length < total

  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="content-container flex scroll-mt-28 flex-col gap-10 py-16 small:py-24"
      data-testid="product-reviews"
    >
      <h2 id="reviews-heading" className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
        Reviews
      </h2>

      {summary.count > 0 && summary.average !== null ? (
        <p className="text-sm text-ink-soft">
          {formatRating(summary.average)} out of 5 from {summary.count}{" "}
          {summary.count === 1 ? "review" : "reviews"}
        </p>
      ) : (
        <p className="text-sm text-ink-soft">No reviews yet.</p>
      )}

      {reviews.length > 0 && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-ink-muted">Sort by</span>
              <select
                value={order}
                onChange={(e) => changeOrder(e.target.value as ReviewOrder)}
                disabled={pending}
                className="storefront-field px-3 text-sm"
                data-testid="review-sort"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <ul
            className={clx(
              "divide-y divide-mist border-y border-mist",
              pending && "opacity-60"
            )}
            aria-busy={pending}
          >
            {reviews.map((review) => (
              <li key={review.id}>
                <ReviewCard review={review} />
              </li>
            ))}
          </ul>

          {hasMore && (
            <div>
              <button
                type="button"
                onClick={loadMore}
                disabled={pending}
                className="btn-secondary"
              >
                {pending ? "Loading" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
