import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import {
  AdminListPartnershipInquiriesQuery,
  AdminUpdatePartnershipInquiry,
} from "../../../modules/partnership/utils/validators"

export const adminPartnershipInquiriesMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/partnership-inquiries",
    middlewares: [validateAndTransformQuery(AdminListPartnershipInquiriesQuery, {})],
  },
  {
    method: ["POST"],
    matcher: "/admin/partnership-inquiries/:id",
    middlewares: [validateAndTransformBody(AdminUpdatePartnershipInquiry)],
  },
]
