import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createOrderHelpRequestWorkflow } from "../../../workflows/create-order-help-request"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import type ProductReviewModuleService from "../../../modules/product-review/service"
import { GUEST_ORDER_FIELDS } from "../../../utils/guest-order-view"
import {
  OrderLinkError,
  orderLinkMatchesEmail,
  verifyOrderLink,
  type VerifiedOrderLink,
} from "../../../utils/order-links"
import {
  countRecentHelpRequests,
  decodePhoto,
  isOrderHelpLimitReached,
  itemIdsBelongToOrder,
  ORDER_HELP_LIMIT_MESSAGE,
  ORDER_HELP_WINDOW_MS,
} from "../../../utils/order-help-input"
import type { StoreOrderHelpType } from "./validators"

const INVALID_LINK_MESSAGE = "This help link is invalid or has expired."
const EXPIRED_LINK_MESSAGE = "This help link has expired. Open the latest email from us for a new one."

type StoreOrderHelpRequest = MedusaRequest<StoreOrderHelpType> & {
  auth_context?: { actor_id?: string }
}

type LinkResult = { ok: true; link: VerifiedOrderLink } | { ok: false; status: 400 | 410; message: string }

/** Verifies a help token. Expired links get 410; anything else invalid gets 400. */
function resolveHelpLink(token: string): LinkResult {
  try {
    return { ok: true, link: verifyOrderLink(token) }
  } catch (error) {
    if (error instanceof OrderLinkError && error.reason === "missing_secret") {
      throw error
    }
    if (error instanceof OrderLinkError && error.reason === "expired") {
      return { ok: false, status: 410, message: EXPIRED_LINK_MESSAGE }
    }
    return { ok: false, status: 400, message: INVALID_LINK_MESSAGE }
  }
}

export const POST = async (req: StoreOrderHelpRequest, res: MedusaResponse) => {
  const body = req.validatedBody
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  let orderId: string
  let customerId: string | null = null
  let link: VerifiedOrderLink | null = null

  if (body.token) {
    const resolved = resolveHelpLink(body.token)
    if (!resolved.ok) {
      res.status(resolved.status).json({ type: resolved.status === 410 ? "expired" : "invalid_data", message: resolved.message })
      return
    }
    if (resolved.link.kind !== "help") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "This link cannot be used to request help")
    }
    if (body.order_id && body.order_id !== resolved.link.orderId) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This link does not belong to this order")
    }
    link = resolved.link
    orderId = link.orderId
  } else {
    const actorId = req.auth_context?.actor_id
    if (!actorId) {
      throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in or use your help link to request help")
    }
    if (!body.order_id) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "order_id is required when signed in")
    }
    customerId = actorId
    orderId = body.order_id
  }

  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: GUEST_ORDER_FIELDS,
    filters: { id: orderId },
  })

  const email = order?.email
  if (link) {
    if (!order || !email || !orderLinkMatchesEmail(link, email)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, INVALID_LINK_MESSAGE)
    }
  } else if (!order || !order.customer_id || order.customer_id !== customerId) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You can only request help for your own orders")
  }
  if (!order || !email) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "This order has no contact email")
  }

  if (!itemIdsBelongToOrder(body.item_ids, order)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Select items from this order")
  }

  const now = new Date()
  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const recent = await service.listOrderHelpRequests(
    {
      order_id: order.id,
      created_at: { $gte: new Date(now.getTime() - ORDER_HELP_WINDOW_MS) },
    },
    { select: ["id", "created_at"] }
  )
  if (isOrderHelpLimitReached(countRecentHelpRequests(recent, now))) {
    res.status(429).json({ type: "too_many_requests", message: ORDER_HELP_LIMIT_MESSAGE })
    return
  }

  const photos = (body.photos ?? []).map((photo) => {
    const decoded = decodePhoto(photo)
    return {
      filename: decoded.filename,
      mime_type: decoded.mimeType,
      content_base64: decoded.data.toString("base64"),
    }
  })

  const { result } = await createOrderHelpRequestWorkflow(req.scope).run({
    input: {
      order_id: order.id,
      customer_id: order.customer_id ?? null,
      email,
      reason: body.reason,
      item_ids: body.item_ids,
      note: body.note,
      photos,
    },
  })

  res.status(201).json({ received: true, reference: result.id })
}
