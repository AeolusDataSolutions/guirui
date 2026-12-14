import { Module } from "@medusajs/framework/utils"
import OrderCodeModuleService from "./service"

export const ORDER_CODE_MODULE = "orderCode"

export default Module(ORDER_CODE_MODULE, {
  service: OrderCodeModuleService,
})
