import {
  authenticate,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import { guardCartCustomer } from "../../middlewares/guard-cart-customer"
import { guardCartSalesChannel } from "../../middlewares/guard-cart-sales-channel"
import { retrieveCartTransformQueryConfig } from "./query-config"
import { GetCartLineItemsBulkParams, StoreAddLineItemsBulk, StoreCompleteMixedSubscriptionCart, StoreSubscriptionPaymentSession } from "./validators"

// Writes need the owner's token when the cart already belongs to a customer;
// guest carts keep the cart id as their only capability. Authenticate first so
// the guard can compare actors, and allow unauthenticated so guest carts and
// the many public cart endpoints keep working.
const cartCustomer = authenticate("customer", ["session", "bearer"], {
  allowUnauthenticated: true,
})

export const storeCartsMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST", "DELETE"],
    matcher: "/store/carts/:id",
    middlewares: [cartCustomer, guardCartCustomer],
  },
  {
    method: ["POST", "DELETE"],
    matcher: "/store/carts/:id/*",
    middlewares: [cartCustomer, guardCartCustomer],
  },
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
    matcher: "/store/carts/:id/subscription-payment-session",
    middlewares: [validateAndTransformBody(StoreSubscriptionPaymentSession)],
  },
  {
    method: ["POST"],
    matcher: "/store/carts/:id/complete-with-subscriptions",
    middlewares: [validateAndTransformBody(StoreCompleteMixedSubscriptionCart)],
  },
  {
    method: ["POST"],
    matcher: "/store/carts/:id/approvals",
    middlewares: [authenticate("customer", ["bearer", "session"])],
  },
]
