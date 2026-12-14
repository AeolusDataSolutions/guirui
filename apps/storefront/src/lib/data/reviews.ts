"use server"

import { sdk } from "@lib/config"
import { FetchError } from "@medusajs/js-sdk"
import { supportEmail } from "@lib/policies"
import { getAuthHeaders } from "./cookies"

export type ReviewOrder = "-created_at" | "created_at" | "-rating" | "rating"

export type StoreReview = {
  id: string
  product_id: string
  display_name: string
  rating: number
  title: string | null
  body: string | null
  verified_purchase: boolean
  reply_body: string | null
  replied_at: string | null
  created_at: string
}

export type ReviewDistribution = {
  "1": number
  "2": number
  "3": number
  "4": number
  "5": number
}

export type ReviewSummary = {
  average: number | null
  count: number
  distribution: ReviewDistribution
}

export type ReviewPage = {
  reviews: StoreReview[]
  count: number
  limit: number
  offset: number
  summary: ReviewSummary
}

export type ReviewLinkItem = {
  id: string
  product_id: string
  product_title: string | null
  product_handle: string | null
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  unit_price: number
  total: number
}

export type ReviewLinkOrder = {
  id: string
  order_code: string | null
  created_at: string
  status: string
  currency_code: string
  country_code: string
  items: ReviewLinkItem[]
  reviewed_product_ids: string[]
}

export type ReviewLink = {
  productId: string
  order: ReviewLinkOrder
}

export type ReviewFormValues = {
  rating: number | null
  title: string
  body: string
  display_name: string
  private_feedback: string
}

export type ReviewFormState = {
  status: "idle" | "success" | "error"
  message?: string
  /** What the customer typed, so the form can show it again after an error. */
  values?: ReviewFormValues
  /** Increments on every submit, so the star input remounts with the kept rating. */
  attempt?: number
}

/** Why a review link could not be opened. Expired only when the backend said 410. */
export type ReviewLinkFailure = "expired" | "invalid" | "unavailable"

export type ReviewLinkResult =
  | { ok: true; link: ReviewLink }
  | { ok: false; reason: ReviewLinkFailure }

type OrderLinkResponse = {
  kind: "help" | "review"
  product_id?: string
  order: ReviewLinkOrder
}

const DEFAULT_PAGE_SIZE = 10
const MAX_DISPLAY_NAME = 60
const MAX_TITLE = 120
const MAX_BODY = 4000
const MAX_PRIVATE_FEEDBACK = 2000

const emptyPage = (limit: number, offset: number): ReviewPage => ({
  reviews: [],
  count: 0,
  limit,
  offset,
  summary: {
    average: null,
    count: 0,
    distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
  },
})

/**
 * Approved reviews for a product, plus a summary over all approved reviews.
 * Never throws: on any failure the product page gets an empty result.
 */
export async function listProductReviews(
  productId: string,
  options: { limit?: number; offset?: number; order?: ReviewOrder } = {}
): Promise<ReviewPage> {
  const limit = options.limit ?? DEFAULT_PAGE_SIZE
  const offset = options.offset ?? 0

  try {
    return await sdk.client.fetch<ReviewPage>(
      `/store/products/${encodeURIComponent(productId)}/reviews`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          order: options.order ?? "-created_at",
        },
        next: { revalidate: 300, tags: ["reviews"] },
      }
    )
  } catch (err) {
    console.error("listProductReviews failed", productId, errorStatus(err))
    return emptyPage(limit, offset)
  }
}

/**
 * Resolves a signed review token to its product and order. A help token, or a
 * review for a product not in the order, comes back as "invalid". 410 is
 * "expired"; 5xx and network failures are "unavailable".
 */
export async function resolveReviewLink(
  token: string
): Promise<ReviewLinkResult> {
  if (!token) return { ok: false, reason: "invalid" }

  try {
    const res = await sdk.client.fetch<OrderLinkResponse>(
      `/store/order-links/${encodeURIComponent(token)}`,
      { method: "GET", cache: "no-store" }
    )

    if (res.kind !== "review" || !res.product_id) {
      return { ok: false, reason: "invalid" }
    }

    return {
      ok: true,
      link: { productId: res.product_id, order: res.order },
    }
  } catch (err) {
    const status = errorStatus(err)

    if (status === 410) return { ok: false, reason: "expired" }
    if (status === 400 || status === 404) return { ok: false, reason: "invalid" }

    console.error("resolveReviewLink failed", status)
    return { ok: false, reason: "unavailable" }
  }
}

/**
 * Posts a review from either a review link (token) or a signed-in customer
 * (order_id + product_id). Reviews are pending until the team approves them.
 */
export async function submitReview(
  state: ReviewFormState,
  formData: FormData
): Promise<ReviewFormState> {
  const attempt = (state.attempt ?? 0) + 1
  const values = readValues(formData)

  const parsed = parseReviewForm(formData)
  if ("error" in parsed) {
    return { status: "error", message: parsed.error, values, attempt }
  }

  const { token, orderId, productId, fields } = parsed

  if (!token && !(orderId && productId)) {
    return {
      status: "error",
      message: "This review form is incomplete. Open it again from your order.",
      values,
      attempt,
    }
  }

  const body = token
    ? { token, ...fields }
    : { order_id: orderId, product_id: productId, ...fields }

  try {
    const headers = token ? {} : await getAuthHeaders()

    await sdk.client.fetch<{ review: { id: string; status: string } }>(
      "/store/reviews",
      { method: "POST", body, headers }
    )

    return {
      status: "success",
      message: "Thank you. Your review has been received.",
      attempt,
    }
  } catch (err) {
    const status = errorStatus(err)
    console.error("submitReview failed", status)
    return {
      status: "error",
      message: reviewErrorMessage(status, !!token),
      values,
      attempt,
    }
  }
}

/** The typed values, read without validation, so a failed submit can show them again. */
function readValues(formData: FormData): ReviewFormValues {
  const text = (key: string) => String(formData.get(key) ?? "").trim()
  const rating = Number(text("rating"))

  return {
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
    title: text("title"),
    body: text("body"),
    display_name: text("display_name"),
    private_feedback: text("private_feedback"),
  }
}

type ParsedReviewForm =
  | { error: string }
  | {
      token: string
      orderId: string
      productId: string
      fields: ReviewFields
    }

type ReviewFields = {
  rating: number
  display_name: string
  publish_consent: true
  title?: string
  body?: string
  private_feedback?: string
}

function parseReviewForm(formData: FormData): ParsedReviewForm {
  const text = (key: string) => String(formData.get(key) ?? "").trim()

  const rating = Number(text("rating"))
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Choose a star rating from 1 to 5." }
  }

  const displayName = text("display_name")
  if (!displayName || displayName.length > MAX_DISPLAY_NAME) {
    return {
      error: `Add a display name of up to ${MAX_DISPLAY_NAME} characters.`,
    }
  }

  if (formData.get("publish_consent") !== "yes") {
    return {
      error:
        "Please tick the box to agree that your review may be published before you send it.",
    }
  }

  const title = text("title")
  const body = text("body")
  const privateFeedback = text("private_feedback")

  if (title.length > MAX_TITLE) {
    return { error: `Keep the title under ${MAX_TITLE} characters.` }
  }
  if (body.length > MAX_BODY) {
    return { error: `Keep the review under ${MAX_BODY} characters.` }
  }
  if (privateFeedback.length > MAX_PRIVATE_FEEDBACK) {
    return {
      error: `Keep the private note under ${MAX_PRIVATE_FEEDBACK} characters.`,
    }
  }

  const fields: ReviewFields = {
    rating,
    display_name: displayName,
    publish_consent: true,
    ...(title ? { title } : {}),
    ...(body ? { body } : {}),
    ...(privateFeedback ? { private_feedback: privateFeedback } : {}),
  }

  return {
    token: text("token"),
    orderId: text("order_id"),
    productId: text("product_id"),
    fields,
  }
}

function errorStatus(err: unknown): number | undefined {
  return err instanceof FetchError ? err.status : undefined
}

function reviewErrorMessage(status: number | undefined, tokenMode: boolean) {
  switch (status) {
    case 400:
      return tokenMode
        ? `This review link has expired. Email ${supportEmail} and we will send you a fresh one.`
        : "Please check the form and try again."
    case 401:
      return "Please sign in to review this product."
    case 403:
      return `We could not match this review to your order. If you think this is a mistake, email ${supportEmail}.`
    case 409:
      return "You've already reviewed this product for this order."
    default:
      return "We could not send your review just now. Please try again in a moment."
  }
}
