export type ReviewStatus = "pending" | "approved" | "rejected"

export type AdminReview = {
  id: string
  product_id: string
  product_title?: string | null
  variant_id: string | null
  order_id: string
  customer_id: string | null
  email: string
  display_name: string
  rating: number
  title: string | null
  body: string | null
  private_feedback: string | null
  status: ReviewStatus
  reject_reason: string | null
  verified_purchase: boolean
  reply_body: string | null
  replied_at: string | null
  published_at: string | null
  created_at: string
  updated_at: string
}

export type AdminHelpRequest = {
  id: string
  order_id: string
  email: string
  reason: "damaged" | "wrong_item" | "lost" | "other"
  item_ids: string[]
  note: string
  photos: { id: string; url: string }[]
  created_at: string
}

export type ReviewListResponse = {
  reviews: AdminReview[]
  count: number
  limit: number
  offset: number
}

export type HelpListResponse = {
  help_requests: AdminHelpRequest[]
  count: number
  limit: number
  offset: number
}

export type ModerationAction =
  | { action: "approve" }
  | { action: "reject"; reject_reason: string }
  | { action: "reply"; reply_body: string }

export type QueryParams = Record<string, string | number | null | undefined>

const REJECT_REASON_MAX = 500
const REPLY_MAX = 2000

export function buildQuery(params: QueryParams): string {
  const parts = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    )

  return parts.length ? `?${parts.join("&")}` : ""
}

export function canSubmitReject(reason: string): boolean {
  const trimmed = reason.trim()
  return trimmed.length >= 1 && trimmed.length <= REJECT_REASON_MAX
}

export function canSubmitReply(body: string): boolean {
  const trimmed = body.trim()
  return trimmed.length >= 1 && trimmed.length <= REPLY_MAX
}

export function errorMessageFromBody(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>
    for (const key of ["message", "error"]) {
      const value = record[key]
      if (typeof value === "string" && value.trim().length > 0) {
        return value
      }
    }
  }

  return `Request failed with status ${status}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  })

  const body = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(errorMessageFromBody(body, response.status))
  }

  return body as T
}

export function listReviews(params: {
  status?: ReviewStatus
  product_id?: string
  order_id?: string
  limit?: number
  offset?: number
}): Promise<ReviewListResponse> {
  return request<ReviewListResponse>(`/admin/reviews${buildQuery(params)}`)
}

export function moderateReview(
  id: string,
  body: ModerationAction
): Promise<{ review: AdminReview }> {
  return request<{ review: AdminReview }>(
    `/admin/reviews/${encodeURIComponent(id)}`,
    { method: "POST", body: JSON.stringify(body) }
  )
}

export function listOrderHelp(params: {
  order_id?: string
  limit?: number
  offset?: number
}): Promise<HelpListResponse> {
  return request<HelpListResponse>(`/admin/order-help${buildQuery(params)}`)
}
