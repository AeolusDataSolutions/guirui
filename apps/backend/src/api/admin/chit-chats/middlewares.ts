import { validateAndTransformBody } from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import {
  AdminChitChatsBatchShipments,
  AdminCreateChitChatsBatch,
} from "./batches/validators"

export const adminChitChatsMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST"],
    matcher: "/admin/chit-chats/batches",
    middlewares: [validateAndTransformBody(AdminCreateChitChatsBatch)],
  },
  {
    method: ["POST"],
    matcher: "/admin/chit-chats/batches/:id/shipments",
    middlewares: [validateAndTransformBody(AdminChitChatsBatchShipments)],
  },
  {
    method: ["POST"],
    matcher: "/admin/chit-chats/batches/:id/remove",
    middlewares: [validateAndTransformBody(AdminChitChatsBatchShipments)],
  },
]
