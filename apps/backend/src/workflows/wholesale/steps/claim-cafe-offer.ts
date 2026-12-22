import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CAFE_OFFER_MODULE } from "../../../modules/cafe-offer"
import type CafeOfferModuleService from "../../../modules/cafe-offer/service"
import { cafeOfferStatus } from "../../../utils/cafe-offer"

type ClaimInput = { offer_id: string; company_id: string }
type Compensation = { offer_id: string } | null

/**
 * Whether the café's offer can still be claimed. Read inside the workflow,
 * under the offer's lock, since another application may have claimed it since
 * the request came in.
 */
export const checkCafeOfferOpenStep = createStep(
  "check-cafe-offer-open",
  async (input: { offer_id: string | null }, { container }) => {
    if (!input.offer_id) return new StepResponse(false)

    const offer = await container
      .resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
      .retrieveCafeOffer(input.offer_id)
    return new StepResponse(cafeOfferStatus(offer) === "open")
  },
)

/**
 * Ties a café's outreach offer to the company that applied through its link.
 * An expired offer, or one another company already claimed, is left alone, so
 * one link can't approve two companies or give both its sample box code.
 */
export const claimCafeOfferStep = createStep(
  "claim-cafe-offer",
  async (input: ClaimInput, { container }) => {
    const offers = container.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
    const offer = await offers.retrieveCafeOffer(input.offer_id)
    if (cafeOfferStatus(offer) !== "open") {
      return new StepResponse(
        { claimed: offer.company_id === input.company_id },
        null as Compensation,
      )
    }
    await offers.updateCafeOffers({
      id: offer.id,
      company_id: input.company_id,
      claimed_at: new Date(),
    })
    return new StepResponse({ claimed: true }, { offer_id: offer.id } as Compensation)
  },
  async (compensation: Compensation, { container }) => {
    if (!compensation) return
    await container
      .resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
      .updateCafeOffers({ id: compensation.offer_id, company_id: null, claimed_at: null })
  },
)
