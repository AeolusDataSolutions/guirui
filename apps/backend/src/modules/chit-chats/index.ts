import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import ChitChatsFulfillmentService from "./service"

export default ModuleProvider(Modules.FULFILLMENT, {
  services: [ChitChatsFulfillmentService],
})
