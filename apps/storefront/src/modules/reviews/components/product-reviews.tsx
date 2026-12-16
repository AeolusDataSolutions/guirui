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
import ChevronDown from "@modules/common/icons/chevron-down"
import ReviewCard from "./review-card"
import StarRating, { formatRating } from "./star-rating"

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
      className="content-container flex scroll-mt-28 flex-col py-16 small:py-24"
      data-testid="product-reviews"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col">
        <div className="flex flex-col gap-6 border-b border-mist pb-8 small:flex-row small:items-end small:justify-between">
          <div className="flex flex-col gap-3">
            <h2
              id="reviews-heading"
              className="editorial-heading text-storefront-mobile-heading small:text-storefront-section"
            >
              Reviews
            </h2>

            {summary.count > 0 && summary.average !== null ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-serif text-3xl leading-none text-ink tabular-nums">
                  {formatRating(summary.average)}
                </span>
                <StarRating value={summary.average} size={17} />
                <span className="text-xs text-ink-muted">
                  Based on {summary.count}{" "}
                  {summary.count === 1 ? "review" : "reviews"}
                </span>
              </div>
            ) : (
              <p className="text-sm text-ink-soft">No reviews yet.</p>
            )}
          </div>

          {total > 1 && (
            <label className="flex items-center gap-2.5 text-xs text-ink-muted">
              <span>Sort by</span>
              <span className="relative inline-flex items-center">
                <select
                  value={order}
                  onChange={(e) => changeOrder(e.target.value as ReviewOrder)}
                  disabled={pending}
                  className="h-9 appearance-none border border-mist bg-paper pl-3 pr-8 text-xs text-ink transition-colors hover:border-ink/60 focus:border-ink focus:outline-none disabled:opacity-50 cursor-pointer"
                  data-testid="review-sort"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size="13"
                  className="pointer-events-none absolute right-2.5 text-ink-muted"
                  aria-hidden="true"
                />
              </span>
            </label>
          )}
        </div>

        {reviews.length > 0 && (
          <>
            <ul
              className={clx(
                "divide-y divide-mist border-b border-mist",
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
              <div className="pt-8">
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
      </div>
    </section>
  )
}
