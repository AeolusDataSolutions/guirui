import { Module } from "@medusajs/framework/utils"
import AmbassadorModuleService from "./service"

export const AMBASSADOR_MODULE = "ambassador"

export default Module(AMBASSADOR_MODULE, {
  service: AmbassadorModuleService,
})
