import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findReturnShippingOption } from "../../../utils/return-shipping-option"

/**
 * Lets a logged-in customer find the "Return by mail" option for POST
 * /store/returns. The built-in shipping-options route needs a cart, which
 * an account page does not have.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const option = await findReturnShippingOption(req.scope)
  res.json({ shipping_option: option })
}
