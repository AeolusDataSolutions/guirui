import { Module } from "@medusajs/framework/utils"
import CafeOfferModuleService from "./service"

export const CAFE_OFFER_MODULE = "cafe_offer"

export default Module(CAFE_OFFER_MODULE, {
  service: CafeOfferModuleService,
})
