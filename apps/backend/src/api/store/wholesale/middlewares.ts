import {
  authenticate,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import {
  gateWholesaleCatalog,
  hideNestedProducts,
} from "../../middlewares/gate-wholesale-catalog"
import { StoreWholesaleApplication } from "./applications/validators"
import { StoreWholesalePriceBreaksQuery } from "./price-breaks/validators"
import { StoreWholesaleQuoteRequest } from "./quote-request/validators"

// Every Store API route that can return product data. Matchers without a method
// also cover the routes below them, such as /store/products/:id.
const CATALOG_ROUTES = [
  "/store/products",
  "/store/product-variants",
  "/store/product-options",
  "/store/product-types",
  "/store/product-tags",
  "/store/product-categories",
  "/store/collections",
  "/store/search",
]

const SHARED_TAXONOMY_ROUTES = ["/store/product-categories", "/store/collections"]

export const storeWholesaleMiddlewares: MiddlewareRoute[] = [
  ...CATALOG_ROUTES.map((matcher) => ({
    matcher,
    middlewares: [
      authenticate("customer", ["session", "bearer"], {
        allowUnauthenticated: true,
      }),
      gateWholesaleCatalog,
    ],
  })),
  ...SHARED_TAXONOMY_ROUTES.map((matcher) => ({
    matcher,
    middlewares: [hideNestedProducts],
  })),
  {
    method: ["POST"],
    matcher: "/store/wholesale/applications",
    // A 4 MB certificate is about 5.6 MB as base64, above the 100 kB default.
    bodyParser: { sizeLimit: "8mb" },
    middlewares: [
      // allowUnregistered: a new applicant has an auth identity but no customer yet.
      authenticate("customer", ["session", "bearer"], {
        allowUnregistered: true,
      }),
      validateAndTransformBody(StoreWholesaleApplication),
    ],
  },
  {
    method: ["GET"],
    matcher: "/store/wholesale/samples",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
  {
    method: ["GET"],
    matcher: "/store/wholesale/price-breaks",
    middlewares: [
      authenticate("customer", ["session", "bearer"]),
      validateAndTransformQuery(StoreWholesalePriceBreaksQuery, {}),
    ],
  },
  {
    method: ["POST"],
    matcher: "/store/wholesale/quote-request",
    middlewares: [
      authenticate("customer", ["session", "bearer"]),
      validateAndTransformBody(StoreWholesaleQuoteRequest),
    ],
  },
]
