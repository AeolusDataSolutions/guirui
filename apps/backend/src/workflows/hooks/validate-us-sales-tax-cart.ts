import { MedusaError } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { usShippingAddressProblem } from "../../modules/us-sales-tax/cart-validation"
import { isUsSalesTaxEnabled } from "../../modules/us-sales-tax/constants"

/**
 * Stops a US cart without a valid ZIP from completing untaxed. The hook runs
 * before the order is created and before payment is authorized. It only reads
 * the cart: mutating it here would not be rolled back if completion fails. A
 * cart that already completed returns its existing order, so it is skipped.
 * A no-op unless Stripe Tax is enabled.
 */
completeCartWorkflow.hooks.validate(async ({ cart }) => {
  if (!isUsSalesTaxEnabled(process.env) || cart?.completed_at) {
    return
  }
  const problem = usShippingAddressProblem(cart?.shipping_address)
  if (problem) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, problem)
  }
})
