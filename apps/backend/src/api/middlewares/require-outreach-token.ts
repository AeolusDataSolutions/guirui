import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isOutreachTokenValid, OUTREACH_TOKEN_ENV } from "../../utils/outreach-token"

/**
 * Lets a request into /outreach only with the outreach tool's token
 * (CAFE_OFFER_API_TOKEN). Read per request, so a changed token applies
 * without a restart of this code path.
 */
export function requireOutreachToken(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const header = req.headers.authorization
  if (!isOutreachTokenValid(typeof header === "string" ? header : undefined, process.env[OUTREACH_TOKEN_ENV])) {
    res.status(401).json({ message: "Unauthorized" })
    return
  }
  next()
}
