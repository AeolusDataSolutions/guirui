import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  createCafeOffersFromBody,
  listCafeOfferSummaries,
} from "../../../workflows/cafe-offer/cafe-offer-api"

/**
 * The outreach tool's way to make café offer links (LEON-557). The
 * requireOutreachToken middleware admits only CAFE_OFFER_API_TOKEN, which can
 * do nothing but these two calls. Same body and answer as
 * POST /admin/cafe-offers.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.status(201).json({ offers: await createCafeOffersFromBody(req.scope, req.body) })
}

/** Status of a CRM café's offers (claimed, code issued), without tokens or emails. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const externalId = typeof req.query.external_id === "string" ? req.query.external_id : undefined
  res.json({ offers: await listCafeOfferSummaries(req.scope, externalId) })
}
