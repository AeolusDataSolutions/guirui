import {
  authenticate,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import { guardCartSalesChannel } from "../../middlewares/guard-cart-sales-channel"
import { retrieveCartTransformQueryConfig } from "./query-config"
import { GetCartLineItemsBulkParams, StoreAddLineItemsBulk } from "./validators"

export const storeCartsMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/carts/:id",
    middlewares: [guardCartSalesChannel],
  },
  {
    matcher: "/store/carts/:id/*",
    middlewares: [guardCartSalesChannel],
  },
  {
    method: ["POST"],
    matcher: "/store/carts/:id/line-items/bulk",
    middlewares: [
      validateAndTransformBody(StoreAddLineItemsBulk),
      validateAndTransformQuery(
        GetCartLineItemsBulkParams,
        retrieveCartTransformQueryConfig,
      ),
    ],
  },
  {
    method: ["POST"],
    matcher: "/store/carts/:id/approvals",
    middlewares: [authenticate("customer", ["bearer", "session"])],
  },
]
