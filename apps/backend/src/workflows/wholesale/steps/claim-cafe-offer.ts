import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { CAFE_OFFER_MODULE } from "../../../modules/cafe-offer"
import type CafeOfferModuleService from "../../../modules/cafe-offer/service"

type ClaimInput = { offer_id: string; company_id: string }
type Compensation = { offer_id: string } | null

/**
 * Ties a café's outreach offer to the company that applied through its link.
 * An offer another company already claimed is left alone, so two applications
 * from one link can't both get the café's sample box code.
 */
export const claimCafeOfferStep = createStep(
  "claim-cafe-offer",
  async (input: ClaimInput, { container }) => {
    const offers = container.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
    const offer = await offers.retrieveCafeOffer(input.offer_id)
    if (offer.company_id) {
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
