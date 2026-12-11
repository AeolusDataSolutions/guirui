import { defineLink } from "@medusajs/framework/utils"
import OrderModule from "@medusajs/medusa/order"
import OrderCodeModule from "../modules/order-code"

/** Lets `query.graph` return `order.order_code.code` and filter order codes. */
export default defineLink(OrderModule.linkable.order, OrderCodeModule.linkable.orderCode)
