import { MedusaService } from "@medusajs/framework/utils"
import { StandingOrder, StandingOrderItem, StandingOrderRun } from "./models"

class StandingOrderModuleService extends MedusaService({
  StandingOrder,
  StandingOrderItem,
  StandingOrderRun,
}) {}

export default StandingOrderModuleService
