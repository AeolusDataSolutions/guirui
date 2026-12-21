import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { CAFE_OFFER_MODULE } from "../../modules/cafe-offer"
import type CafeOfferModuleService from "../../modules/cafe-offer/service"
import { issueCafeOfferCodeWorkflow } from "./issue-cafe-offer-code"

/** The café offer a company applied through, if any. */
export async function cafeOfferForCompany(container: MedusaContainer, companyId: string) {
  const offers = container.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
  const [offer] = await offers.listCafeOffers({ company_id: companyId }, { take: 1 })
  return offer
}

/** Gives the company its own sample box code once; safe to run again. */
export async function ensureCafeOfferCode(container: MedusaContainer, companyId: string) {
  const offer = await cafeOfferForCompany(container, companyId)
  if (!offer || offer.promotion_code) return offer

  const locking = container.resolve(Modules.LOCKING)
  return locking.execute(`cafe-offer-code:${offer.id}`, async () => {
    const current = await cafeOfferForCompany(container, companyId)
    if (!current || current.promotion_code) return current
    await issueCafeOfferCodeWorkflow(container).run({
      input: { offer_id: current.id, company_id: companyId },
    })
    return cafeOfferForCompany(container, companyId)
  }, { timeout: 60 })
}

