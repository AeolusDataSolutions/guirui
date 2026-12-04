import { MedusaService } from "@medusajs/framework/utils"
import PartnershipInquiry from "./models/partnership-inquiry"

class PartnershipModuleService extends MedusaService({
  PartnershipInquiry,
}) {}

export default PartnershipModuleService
