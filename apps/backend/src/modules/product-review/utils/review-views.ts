export type ReviewRow = {
  id: string
  product_id: string
  order_id: string
  customer_id: string | null
  email: string
  display_name: string
  rating: number
  title: string | null
  body: string | null
  private_feedback: string | null
  status: "pending" | "approved" | "rejected"
  verified_purchase: boolean
  reply_body: string | null
  replied_at: Date | null
  created_at: Date
}

export type StoreReview = {
  id: string
  product_id: string
  display_name: string
  rating: number
  title: string | null
  body: string | null
  verified_purchase: boolean
  reply_body: string | null
  replied_at: Date | null
  created_at: Date
}

/** Public shape for storefront routes. Never add email or private feedback here. */
export function toStoreReview(review: ReviewRow): StoreReview {
  return {
    id: review.id,
    product_id: review.product_id,
    display_name: review.display_name,
    rating: review.rating,
    title: review.title,
    body: review.body,
    verified_purchase: review.verified_purchase,
    reply_body: review.reply_body,
    replied_at: review.replied_at,
    created_at: review.created_at,
  }
}

/**
 * Stable partition: pending reviews first, then everything else, keeping the
 * incoming order inside each group. Returns a new array.
 */
export function pendingFirst<T extends { status: ReviewRow["status"] }>(rows: T[]): T[] {
  const pending = rows.filter((row) => row.status === "pending")
  const rest = rows.filter((row) => row.status !== "pending")
  return [...pending, ...rest]
}
