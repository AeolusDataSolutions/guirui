"use client"

import { useState, useTransition } from "react"
import {
  listProductReviews,
  type ReviewOrder,
  type ReviewPage,
  type ReviewSummary,
  type StoreReview,
} from "@lib/data/reviews"
import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"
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

const STAR_LEVELS = [5, 4, 3, 2, 1] as const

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
      className="content-container py-12 small:py-16 scroll-mt-28 flex flex-col gap-10"
      data-testid="product-reviews"
    >
      <div className="flex flex-col gap-3">
        <Eyebrow>Reviews from verified buyers</Eyebrow>
        <h2
          id="reviews-heading"
          className="editorial-heading text-3xl small:text-5xl"
        >
          Reviews
        </h2>
      </div>

      {summary.count > 0 && summary.average !== null ? (
        <div className="grid grid-cols-1 small:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-8">
          <div className="flex flex-col gap-3">
            <p className="display text-6xl tabular-nums text-ink">
              {formatRating(summary.average)}
            </p>
            <StarRating value={summary.average} size={20} />
            <p className="font-mono text-xs uppercase tracking-label text-ink-muted">
              Based on {summary.count}{" "}
              {summary.count === 1 ? "review" : "reviews"}
            </p>
          </div>
          <ul className="flex flex-col gap-2" aria-label="Ratings breakdown">
            {STAR_LEVELS.map((level) => {
              const count = summary.distribution[String(level) as "5"] ?? 0
              const percent = summary.count
                ? Math.round((count / summary.count) * 100)
                : 0
              return (
                <li
                  key={level}
                  className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-3 font-mono text-xs"
                >
                  <span className="uppercase tracking-label">{level} star</span>
                  <span
                    className="block h-3 border border-mist bg-paper-light"
                    role="presentation"
                  >
                    <span
                      className="block h-full bg-matcha"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                  <span className="tabular-nums text-right">{count}</span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <p className="bg-paper-light border border-mist p-6 font-sans text-sm text-ink-soft max-w-xl">
          No reviews yet. Reviews come only from verified buyers.
        </p>
      )}

      {reviews.length > 0 && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <label className="flex flex-col gap-1 font-mono text-xs uppercase tracking-label">
              <span className="text-ink-muted">Sort by</span>
              <select
                value={order}
                onChange={(e) => changeOrder(e.target.value as ReviewOrder)}
                disabled={pending}
                className="border border-mist-strong bg-paper-light px-3 py-2 font-mono text-sm text-ink focus:border-matcha focus:outline-none"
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
              "grid grid-cols-1 small:grid-cols-2 gap-5",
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
                className="btn-outline"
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
