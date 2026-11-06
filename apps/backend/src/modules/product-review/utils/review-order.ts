export type ReviewSort = "-created_at" | "created_at" | "-rating" | "rating"

export type ReviewSortDirection = "ASC" | "DESC"

/**
 * Sort clause for the store reviews list. The chosen field and direction come
 * first, then the other fields break ties in the same direction: rating, then
 * created_at, then id. Ties are common (many 5-star reviews), so this keeps
 * paging stable across requests.
 */
export function reviewSortOrder(sort: ReviewSort): Record<string, ReviewSortDirection> {
  const direction: ReviewSortDirection = sort.startsWith("-") ? "DESC" : "ASC"
  if (sort.replace(/^-/, "") === "rating") {
    return { rating: direction, created_at: direction, id: direction }
  }
  return { created_at: direction, id: direction }
}
