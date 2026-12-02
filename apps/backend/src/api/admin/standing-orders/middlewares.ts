import { validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import { AdminListStandingOrdersParams, AdminStandingOrderAction } from "./validators"

export const adminStandingOrdersMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/admin/standing-orders",
    middlewares: [validateAndTransformQuery(AdminListStandingOrdersParams, { defaults: ["id"], isList: true })],
  },
  ...["pause", "resume", "cancel"].map(
    (action): MiddlewareRoute => ({
      method: ["POST"],
      matcher: `/admin/standing-orders/:id/${action}`,
      middlewares: [validateAndTransformBody(AdminStandingOrderAction)],
    }),
  ),
  {
    method: ["POST"],
    matcher: "/admin/standing-orders/runs/:runId/retry",
    middlewares: [validateAndTransformBody(AdminStandingOrderAction)],
  },
]
