import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  createCafeOffersFromBody,
  listCafeOfferSummaries,
} from "../../../workflows/cafe-offer/cafe-offer-api"

/**
 * Makes café sample-box offer links without server access (LEON-557), for
 * the admin. Body: { cafes: [{ external_id, country, business_name, address,
 * city, state, zip, website_or_social, email }], days? }. Answers with one
 * result per row, in order. The outreach tool uses /outreach/cafe-offers.
 */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.status(201).json({ offers: await createCafeOffersFromBody(req.scope, req.body) })
}

/** Lists offers for one CRM café, or the newest 50, without tokens' emails. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const externalId = typeof req.query.external_id === "string" ? req.query.external_id : undefined
  res.json({ offers: await listCafeOfferSummaries(req.scope, externalId) })
}
