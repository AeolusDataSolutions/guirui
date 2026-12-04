import { MedusaService } from "@medusajs/framework/utils"
import Ambassador from "./models/ambassador"
import AmbassadorApplication from "./models/ambassador-application"
import AmbassadorPayout from "./models/ambassador-payout"

class AmbassadorModuleService extends MedusaService({
  Ambassador,
  AmbassadorApplication,
  AmbassadorPayout,
}) {}

export default AmbassadorModuleService
