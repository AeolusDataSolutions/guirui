import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import {
  AdminAmbassadorReportQuery,
  AdminCreateAmbassador,
  AdminCreateAmbassadorPayout,
  AdminListAmbassadorApplicationsQuery,
  AdminListAmbassadorsQuery,
  AdminUpdateAmbassador,
  AdminUpdateAmbassadorApplication,
} from "../../../modules/ambassador/utils/validators"

export const adminAmbassadorsMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/ambassadors",
    middlewares: [validateAndTransformQuery(AdminListAmbassadorsQuery, {})],
  },
  {
    method: ["POST"],
    matcher: "/admin/ambassadors",
    middlewares: [validateAndTransformBody(AdminCreateAmbassador)],
  },
  {
    method: ["GET"],
    matcher: "/admin/ambassadors/report",
    middlewares: [validateAndTransformQuery(AdminAmbassadorReportQuery, {})],
  },
  {
    method: ["GET"],
    matcher: "/admin/ambassadors/report.csv",
    middlewares: [validateAndTransformQuery(AdminAmbassadorReportQuery, {})],
  },
  {
    method: ["POST"],
    matcher: "/admin/ambassadors/:id",
    middlewares: [validateAndTransformBody(AdminUpdateAmbassador)],
  },
  {
    method: ["POST"],
    matcher: "/admin/ambassadors/:id/payouts",
    middlewares: [validateAndTransformBody(AdminCreateAmbassadorPayout)],
  },
  {
    method: ["GET"],
    matcher: "/admin/ambassador-applications",
    middlewares: [validateAndTransformQuery(AdminListAmbassadorApplicationsQuery, {})],
  },
  {
    method: ["POST"],
    matcher: "/admin/ambassador-applications/:id",
    middlewares: [validateAndTransformBody(AdminUpdateAmbassadorApplication)],
  },
]
