import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { assertEnrollment, enrollmentCart } from "../../../../../workflows/retail-subscriptions/enrollment"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const cart = await enrollmentCart(req.scope, { id: req.params.id })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  const quote = await assertEnrollment(req.scope, cart, req.auth_context?.actor_id, true, { allowLinkedCustomer: true })
  if (!quote) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Subscription shipping quote unavailable")
  const { shipping_option_id, amount, currency_code } = quote
  res.json({ shipping_option_id, amount, currency_code })
}
