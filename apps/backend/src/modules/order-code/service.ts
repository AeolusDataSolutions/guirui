import { MedusaService } from "@medusajs/framework/utils"
import OrderCode from "./models/order-code"

class OrderCodeModuleService extends MedusaService({
  OrderCode,
}) {}

export default OrderCodeModuleService
