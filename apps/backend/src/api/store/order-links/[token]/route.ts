import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getLastFulfillmentStatus, getLastPaymentStatus } from "@medusajs/medusa/core-flows"
import { PRODUCT_REVIEW_MODULE } from "../../../../modules/product-review"
import type ProductReviewModuleService from "../../../../modules/product-review/service"
import { buildOrderLinkResponse, GUEST_ORDER_FIELDS } from "../../../../utils/guest-order-view"
import {
  OrderLinkError,
  orderLinkMatchesEmail,
  signReviewLink,
  verifyOrderLink,
  type VerifiedOrderLink,
} from "../../../../utils/order-links"
import { findReturnShippingOption } from "../../../../utils/return-shipping-option"

type AggregateStatusInput = Parameters<typeof getLastPaymentStatus>[0]

const INVALID_LINK_MESSAGE = "This link is invalid or has expired."
const EXPIRED_LINK_MESSAGE = "This link has expired."

/**
 * Resolves a signed help or review link for a guest. Responds 400 for a bad
 * link, 410 for an expired one. Only the guest view leaves the server.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  let link: VerifiedOrderLink
  try {
    link = verifyOrderLink(req.params.token)
  } catch (error) {
    if (error instanceof OrderLinkError && error.reason === "missing_secret") {
      throw error
    }
    if (error instanceof OrderLinkError && error.reason === "expired") {
      res.status(410).json({ type: "expired", message: EXPIRED_LINK_MESSAGE })
      return
    }
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: GUEST_ORDER_FIELDS,
    filters: { id: link.orderId },
  })

  const email = order?.email
  if (!order || !email || !orderLinkMatchesEmail(link, email)) {
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return
  }

  const reviews: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const existing = await reviews.listProductReviews(
    { order_id: order.id },
    { select: ["product_id"] }
  )
  const reviewedProductIds = existing.map((review) => review.product_id)

  const returnOption =
    link.kind === "help" ? await findReturnShippingOption(req.scope) : null

  // The core status helpers read fulfillments, items and payments at runtime. The
  // generated query type is narrower than their OrderDetailDTO parameter, so cast once here.
  const aggregateInput = order as unknown as AggregateStatusInput
  const orderWithStatus = {
    ...order,
    payment_status: getLastPaymentStatus(aggregateInput),
    fulfillment_status: getLastFulfillmentStatus(aggregateInput),
  }

  res.json(
    buildOrderLinkResponse({
      link:
        link.kind === "review"
          ? { kind: "review", productId: link.productId }
          : { kind: "help" },
      order: orderWithStatus,
      reviewedProductIds,
      signReview: (productId) =>
        signReviewLink({ orderId: order.id, productId, email }),
      returnShippingOptionId: returnOption?.id ?? null,
    })
  )
}
