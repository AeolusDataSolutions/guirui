import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { US_SALES_TAX_METADATA_PREFIX } from "../modules/us-sales-tax/constants"
import { STANDING_ORDER_RESERVED_METADATA_PREFIX } from "./standing-order/reserved-metadata"

/**
 * POST /store/carts and POST /store/carts/:id accept free-form cart metadata,
 * and completing the cart copies it onto the order. A customer could set
 * `us_sales_tax_transaction_id` and make the order look already recorded in
 * Stripe, so it would never be committed. This guard silently drops every
 * metadata key reserved for the us-sales-tax module and for standing order runs.
 *
 * Medusa registers the core body validation (validateAndTransformBody) before
 * project middlewares, so this guard runs after it and must clean both
 * `req.body` and `req.validatedBody`: the core handlers read the latter, and
 * zod gives it its own copy of the metadata. If the order ever flips, the
 * validator would parse an already clean `req.body`, so both orders are safe.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isReserved(key: string): boolean {
  return (
    key.startsWith(US_SALES_TAX_METADATA_PREFIX) ||
    key.startsWith(STANDING_ORDER_RESERVED_METADATA_PREFIX)
  )
}

/**
 * Returns the body without reserved metadata keys. Any other body, and a body
 * with nothing to remove, comes back as the same object. The input is never
 * changed.
 */
export function withoutReservedMetadata(body: unknown): unknown {
  if (!isRecord(body) || !isRecord(body.metadata)) {
    return body
  }
  const entries = Object.entries(body.metadata)
  if (!entries.some(([key]) => isReserved(key))) {
    return body
  }
  return {
    ...body,
    metadata: Object.fromEntries(entries.filter(([key]) => !isReserved(key))),
  }
}

/** Express middleware for POST /store/carts and POST /store/carts/:id. */
export function stripReservedCartMetadata(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
): void {
  req.body = withoutReservedMetadata(req.body)
  if (req.validatedBody !== undefined) {
    req.validatedBody = withoutReservedMetadata(req.validatedBody)
  }
  next()
}
