import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * The built-in POST /store/returns is unauthenticated, and its schema accepts
 * fields only staff should set. A customer could mark their own return as
 * received, pick a stock location or set the return shipping price. This guard
 * rejects those fields before the core route runs.
 */

export type StaffOnlyReturnFieldCheck = { ok: true } | { ok: false; message: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** A field counts as set when it is present and not null. A price of 0 is set. */
function isSet(value: unknown): boolean {
  return value !== undefined && value !== null
}

export function rejectStaffOnlyReturnFields(body: unknown): StaffOnlyReturnFieldCheck {
  if (!isRecord(body)) {
    return { ok: true }
  }

  const forbidden: string[] = []
  if (isSet(body.receive_now)) {
    forbidden.push("receive_now")
  }
  if (isSet(body.location_id)) {
    forbidden.push("location_id")
  }
  if (isRecord(body.return_shipping) && isSet(body.return_shipping.price)) {
    forbidden.push("return_shipping.price")
  }

  if (forbidden.length === 0) {
    return { ok: true }
  }
  return { ok: false, message: `${forbidden.join(", ")} can only be set by staff` }
}

/** Express middleware for POST /store/returns. */
export function guardStaffOnlyReturnFields(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
): void {
  const check = rejectStaffOnlyReturnFields(req.body)
  if (!check.ok) {
    res.status(400).json({ type: "invalid_data", message: check.message })
    return
  }
  next()
}
