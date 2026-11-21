import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { createProductReviewWorkflow } from "../../../workflows/create-product-review"
import { reviewErrorResponse } from "../../../modules/product-review/utils/eligibility"
import { OrderLinkError, verifyOrderLink, type VerifiedOrderLink } from "../../../utils/order-links"
import type { StoreCreateReviewType } from "./validators"

const INVALID_LINK_MESSAGE = "This review link is invalid or has expired."

type StoreCreateReviewRequest = MedusaRequest<StoreCreateReviewType> & {
  auth_context?: { actor_id?: string }
}

/** Verifies a review link. Only the generic message reaches the client. */
function verifyReviewToken(token: string): VerifiedOrderLink {
  try {
    return verifyOrderLink(token)
  } catch (error) {
    if (error instanceof OrderLinkError && error.reason === "missing_secret") {
      // Server misconfiguration, not a bad link: surface it as a 500.
      throw error
    }
    throw new MedusaError(MedusaError.Types.INVALID_DATA, INVALID_LINK_MESSAGE)
  }
}

export const POST = async (req: StoreCreateReviewRequest, res: MedusaResponse) => {
  const body = req.validatedBody

  let auth: { kind: "token"; link: VerifiedOrderLink } | { kind: "customer"; customerId: string }
  let orderId: string
  let productId: string

  if (body.token) {
    const link = verifyReviewToken(body.token)
    if (link.kind !== "review") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, INVALID_LINK_MESSAGE)
    }
    auth = { kind: "token", link }
    orderId = link.orderId
    productId = link.productId
  } else {
    const customerId = req.auth_context?.actor_id
    if (!customerId) {
      throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in or use your review link to leave a review")
    }
    if (!body.order_id || !body.product_id) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "order_id and product_id are required")
    }
    auth = { kind: "customer", customerId }
    orderId = body.order_id
    productId = body.product_id
  }

  try {
    const { result } = await createProductReviewWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        product_id: productId,
        auth,
        rating: body.rating,
        title: body.title || null,
        body: body.body || null,
        display_name: body.display_name,
        private_feedback: body.private_feedback || null,
      },
    })
    res.status(201).json({ review: { id: result.id, status: result.status } })
  } catch (error) {
    // Workflow errors arrive as plain { type, message } objects, so the mapping
    // reads the type rather than checking for MedusaError instances.
    const denied = reviewErrorResponse(error)
    if (denied === null) {
      throw error
    }
    res.status(denied.status).json({ message: denied.message })
  }
}
