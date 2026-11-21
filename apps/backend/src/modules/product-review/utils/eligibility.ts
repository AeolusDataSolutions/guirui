import { MedusaError } from "@medusajs/framework/utils"
import {
  orderLinkMatchesEmail,
  type VerifiedOrderLink,
} from "../../../utils/order-links"

export type EligibilityOrderItem = {
  product_id: string | null
  variant_id: string | null
}

export type EligibilityFulfillment = {
  shipped_at: Date | string | null
  canceled_at: Date | string | null
}

export type EligibilityOrder = {
  id: string
  email: string
  customer_id: string | null
  status: string | null
  canceled_at: Date | string | null
  items: EligibilityOrderItem[]
  fulfillments: EligibilityFulfillment[]
}

/** The order as the query graph returns it: every field may be missing or null. */
export type RawReviewOrder = {
  id: string
  email?: string | null
  customer_id?: string | null
  status?: string | null
  canceled_at?: Date | string | null
  items?: ({ product_id?: string | null; variant_id?: string | null } | null | undefined)[] | null
  fulfillments?:
    | ({ shipped_at?: Date | string | null; canceled_at?: Date | string | null } | null | undefined)[]
    | null
}

export type EligibilityAuth =
  | { kind: "token"; link: VerifiedOrderLink }
  | { kind: "customer"; customerId: string }

export type EligibilityInput = {
  order: EligibilityOrder
  productId: string
  auth: EligibilityAuth
  /** True when a review already exists for this order and product. */
  existing: boolean
}

export type EligibilityResult =
  | { ok: true; variantId: string | null; verifiedPurchase: true }
  | { ok: false; status: 400 | 403 | 409; reason: string }

type DenyStatus = 400 | 403 | 409
type ErrorType = (typeof MedusaError.Types)[keyof typeof MedusaError.Types]

const deny = (status: DenyStatus, reason: string): EligibilityResult => ({
  ok: false,
  status,
  reason,
})

/** Maps the raw query result to the eligibility shape, dropping null rows. */
export function toEligibilityOrder(raw: RawReviewOrder): EligibilityOrder {
  return {
    id: raw.id,
    email: raw.email ?? "",
    customer_id: raw.customer_id ?? null,
    status: raw.status ?? null,
    canceled_at: raw.canceled_at ?? null,
    items: (raw.items ?? [])
      .filter((item) => item != null)
      .map((item) => ({
        product_id: item.product_id ?? null,
        variant_id: item.variant_id ?? null,
      })),
    fulfillments: (raw.fulfillments ?? [])
      .filter((fulfillment) => fulfillment != null)
      .map((fulfillment) => ({
        shipped_at: fulfillment.shipped_at ?? null,
        canceled_at: fulfillment.canceled_at ?? null,
      })),
  }
}

function checkTokenAuth(
  input: EligibilityInput,
  link: VerifiedOrderLink
): EligibilityResult | null {
  if (link.kind !== "review") {
    return deny(400, "This link cannot be used to write a review")
  }
  if (link.orderId !== input.order.id) {
    return deny(403, "This link does not belong to this order")
  }
  if (link.productId !== input.productId) {
    return deny(403, "This link does not belong to this product")
  }
  if (!orderLinkMatchesEmail(link, input.order.email)) {
    return deny(403, "This link does not match the order")
  }
  return null
}

function checkCustomerAuth(
  input: EligibilityInput,
  customerId: string
): EligibilityResult | null {
  if (!input.order.customer_id || input.order.customer_id !== customerId) {
    return deny(403, "You can only review products from your own orders")
  }
  return null
}

/**
 * A verified purchase means the order shipped. Canceled orders never qualify,
 * and a fulfillment only counts when it shipped and was not canceled.
 */
function checkOrderReviewable(order: EligibilityOrder): EligibilityResult | null {
  if (order.status === "canceled" || order.canceled_at != null) {
    return deny(403, "Canceled orders can't be reviewed")
  }
  const shipped = order.fulfillments.some(
    (fulfillment) => fulfillment.shipped_at != null && fulfillment.canceled_at == null
  )
  if (!shipped) {
    return deny(403, "Reviews open once an item from this order has shipped")
  }
  return null
}

/**
 * Decides whether an order may carry a review for a product. Pure: the caller
 * loads the order and the existing-review flag, and maps the result to HTTP.
 * Order of checks: authorisation, the product being in the order, the order
 * being reviewable (not canceled, shipped), then the one-review rule.
 */
export function checkReviewEligibility(input: EligibilityInput): EligibilityResult {
  const authFailure =
    input.auth.kind === "token"
      ? checkTokenAuth(input, input.auth.link)
      : checkCustomerAuth(input, input.auth.customerId)
  if (authFailure) {
    return authFailure
  }

  const item = input.order.items.find(
    (line) => line.product_id === input.productId
  )
  if (!item) {
    return deny(403, "This product is not in the order")
  }

  const reviewable = checkOrderReviewable(input.order)
  if (reviewable) {
    return reviewable
  }

  if (input.existing) {
    return deny(409, "A review for this product already exists")
  }

  return { ok: true, variantId: item.variant_id, verifiedPurchase: true }
}

const ERROR_TYPE_BY_STATUS: Record<DenyStatus, ErrorType> = {
  400: MedusaError.Types.INVALID_DATA,
  403: MedusaError.Types.NOT_ALLOWED,
  409: MedusaError.Types.DUPLICATE_ERROR,
}

/** The MedusaError type a workflow step throws for a denied eligibility status. */
export function eligibilityErrorType(status: DenyStatus): ErrorType {
  return ERROR_TYPE_BY_STATUS[status]
}

const DENY_STATUS_BY_ERROR_TYPE = new Map<string, DenyStatus>([
  [MedusaError.Types.INVALID_DATA, 400],
  [MedusaError.Types.NOT_ALLOWED, 403],
  [MedusaError.Types.DUPLICATE_ERROR, 409],
])

const FALLBACK_MESSAGE = "This review could not be saved."

export type ReviewErrorResponse = { status: DenyStatus; message: string }

/**
 * Maps an error thrown by the review workflows to the HTTP status and message
 * the route returns, or null for anything else so the route rethrows it.
 *
 * Workflow errors reach the route as plain objects ({ type, message }), not as
 * MedusaError instances, so the type is read from the `type` property.
 */
export function reviewErrorResponse(error: unknown): ReviewErrorResponse | null {
  if (typeof error !== "object" || error === null || !("type" in error)) {
    return null
  }
  const { type, message } = error as { type: unknown; message?: unknown }
  if (typeof type !== "string") {
    return null
  }
  const status = DENY_STATUS_BY_ERROR_TYPE.get(type)
  if (status === undefined) {
    return null
  }
  return {
    status,
    message: typeof message === "string" && message !== "" ? message : FALLBACK_MESSAGE,
  }
}
