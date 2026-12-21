import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { CAFE_OFFER_MODULE } from "../../../modules/cafe-offer"
import type CafeOfferModuleService from "../../../modules/cafe-offer/service"
import { CAFE_OFFER_TTL_DAYS, cafeOfferStatus } from "../../../utils/cafe-offer"
import { createCafeOfferLinks } from "../../../workflows/cafe-offer/create-cafe-offer-links"

const MAX_ROWS = 500

/**
 * Makes café sample-box offer links without server access (LEON-557), for
 * the admin and the outreach tool. Body: { cafes: [{ external_id, country,
 * business_name, address, city, state, zip, website_or_social, email }],
 * days? }. Answers with one result per row, in order.
 */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const body = (req.body ?? {}) as { cafes?: unknown; days?: unknown }
  if (!Array.isArray(body.cafes) || body.cafes.length === 0 || body.cafes.length > MAX_ROWS) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `cafes must be a list of 1 to ${MAX_ROWS} cafés`,
    )
  }
  const days = body.days === undefined ? CAFE_OFFER_TTL_DAYS : Number(body.days)
  if (!Number.isFinite(days) || days <= 0 || days > 365) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "days must be between 1 and 365")
  }

  const results = await createCafeOfferLinks(
    req.scope,
    body.cafes as Record<string, unknown>[],
    days,
  )
  res.status(201).json({ offers: results })
}

/** Lists offers for one CRM café, or the newest 50, without tokens' emails. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const externalId = typeof req.query.external_id === "string" ? req.query.external_id : undefined
  const offers = await req.scope
    .resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
    .listCafeOffers(externalId ? { external_id: externalId } : {}, {
      take: 50,
      order: { created_at: "DESC" },
    })
  res.json({
    offers: offers.map((offer) => ({
      id: offer.id,
      external_id: offer.external_id,
      business_name: offer.business_name,
      country: offer.country,
      status: cafeOfferStatus(offer),
      expires_at: offer.expires_at,
      company_id: offer.company_id,
      claimed_at: offer.claimed_at,
      has_code: Boolean(offer.promotion_code),
    })),
  })
}
