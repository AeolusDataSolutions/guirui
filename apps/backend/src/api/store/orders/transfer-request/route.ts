import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { requestOrderTransferByNumberWorkflow } from "../../../../workflows/request-order-transfer/request-order-transfer-by-number"
import type { StoreRequestOrderTransferByNumberType } from "./validators"

/**
 * Lets a signed-in shopper ask to move a past guest order into their account
 * by public order code. The order's email must match the shopper's account email.
 * Medusa emails a confirmation link to that address; the shopper accepts it on the storefront.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<StoreRequestOrderTransferByNumberType>,
  res: MedusaResponse,
) {
  try {
    const { result } = await requestOrderTransferByNumberWorkflow(req.scope).run({
      input: {
        order_code: req.validatedBody.order_code,
        customer_id: req.auth_context.actor_id,
      },
    })

    res.json(result)
  } catch (error) {
    // Medusa's error handler replaces a conflict's message with a generic
    // idempotency hint, so the friendly message is sent from here.
    const failure = error as { type?: string; message?: string }
    if (failure?.type === MedusaError.Types.CONFLICT) {
      res.status(409).json({ type: failure.type, message: failure.message })
      return
    }
    throw error
  }
}
