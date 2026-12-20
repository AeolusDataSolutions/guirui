import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CAFE_OFFER_MODULE } from "../../../../../modules/cafe-offer"
import type CafeOfferModuleService from "../../../../../modules/cafe-offer/service"
import {
  cafeOfferPrefill,
  cafeOfferStatus,
  isCafeOfferToken,
} from "../../../../../utils/cafe-offer"

/**
 * Lets the application form fill in a café's business details from its own
 * outreach link. Answers 404 for an unknown token and 410 once the offer has
 * expired or been used. Never returns the email the offer was sent to.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const token = req.params.token
  if (!isCafeOfferToken(token)) {
    res.status(404).json({ type: "not_found" })
    return
  }

  const offers = req.scope.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
  const [offer] = await offers.listCafeOffers({ token }, { take: 1 })
  if (!offer) {
    res.status(404).json({ type: "not_found" })
    return
  }
  if (cafeOfferStatus(offer) !== "open") {
    res.status(410).json({ type: "expired" })
    return
  }

  res.set("Cache-Control", "private, no-store")
  res.json({ offer: cafeOfferPrefill(offer) })
}
