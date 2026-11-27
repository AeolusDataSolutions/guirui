import {
  authenticate,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import { StoreWholesaleApplication } from "./applications/validators"

export const storeWholesaleMiddlewares: MiddlewareRoute[] = [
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
]
