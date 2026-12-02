import { Module } from "@medusajs/framework/utils"
import StandingOrderModuleService from "./service"

export const STANDING_ORDER_MODULE = "standingOrder"

export default Module(STANDING_ORDER_MODULE, {
  service: StandingOrderModuleService,
})
