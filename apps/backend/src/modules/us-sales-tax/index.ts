import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { UsSalesTaxProvider } from "./service"

export default ModuleProvider(Modules.TAX, {
  services: [UsSalesTaxProvider],
})
