import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Medusa's list routes accept `limit` and `offset` as numbers but do not
 * require them to be non-negative. A negative value reaches the database and
 * surfaces as an opaque 500 (`GET /store/products?offset=-5`). Reject it as a
 * client error instead, before any route runs.
 */
export const NEGATIVE_INTEGER = /^-\d+$/

export const guardPaginationQuery = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const query = (req.query ?? {}) as Record<string, unknown>

  for (const key of ["limit", "offset"]) {
    const raw = query[key]

    if (raw === undefined) {
      continue
    }

    const values = Array.isArray(raw) ? raw : [raw]

    if (values.some((value) => typeof value === "string" && NEGATIVE_INTEGER.test(value.trim()))) {
      res.status(400).json({
        type: "invalid_data",
        message: `Invalid request: '${key}' must be zero or greater.`,
      })
      return
    }
  }

  next()
}
