import { MedusaService } from "@medusajs/framework/utils"
import CafeOffer from "./models/cafe-offer"

class CafeOfferModuleService extends MedusaService({
  CafeOffer,
}) {}

export default CafeOfferModuleService
