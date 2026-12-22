import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { CAFE_OFFER_MODULE } from "../../modules/cafe-offer"
import type CafeOfferModuleService from "../../modules/cafe-offer/service"
import { CAFE_OFFER_TTL_DAYS, cafeOfferStatus } from "../../utils/cafe-offer"
import { type CafeOfferLinkResult, createCafeOfferLinks } from "./create-cafe-offer-links"

export const CAFE_OFFER_API_MAX_ROWS = 500

/**
 * Checks a { cafes, days? } body and makes the links. Shared by the admin
 * route and the outreach token route, so both behave the same.
 */
export async function createCafeOffersFromBody(
  container: MedusaContainer,
  rawBody: unknown,
): Promise<CafeOfferLinkResult[]> {
  const body = (rawBody ?? {}) as { cafes?: unknown; days?: unknown }
  if (
    !Array.isArray(body.cafes) ||
    body.cafes.length === 0 ||
    body.cafes.length > CAFE_OFFER_API_MAX_ROWS
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `cafes must be a list of 1 to ${CAFE_OFFER_API_MAX_ROWS} cafés`,
    )
  }
  const days = body.days === undefined ? CAFE_OFFER_TTL_DAYS : Number(body.days)
  if (!Number.isFinite(days) || days <= 0 || days > 365) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "days must be between 1 and 365")
  }
  return createCafeOfferLinks(container, body.cafes as Record<string, unknown>[], days)
}

/** Offers for one CRM café, or the newest 50, without tokens or emails. */
export async function listCafeOfferSummaries(
  container: MedusaContainer,
  externalId: string | undefined,
) {
  const offers = await container
    .resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
    .listCafeOffers(externalId ? { external_id: externalId } : {}, {
      take: 50,
      order: { created_at: "DESC" },
    })
  return offers.map((offer) => ({
    id: offer.id,
    external_id: offer.external_id,
    business_name: offer.business_name,
    country: offer.country,
    status: cafeOfferStatus(offer),
    expires_at: offer.expires_at,
    company_id: offer.company_id,
    claimed_at: offer.claimed_at,
    has_code: Boolean(offer.promotion_code),
  }))
}
