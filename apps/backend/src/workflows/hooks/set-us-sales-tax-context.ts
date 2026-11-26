import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  updateOrderTaxLinesWorkflow,
  updateTaxLinesWorkflow,
  upsertTaxLinesWorkflow,
} from "@medusajs/medusa/core-flows"
import { isUsSalesTaxEnabled } from "../../modules/us-sales-tax/constants"
import {
  contextFromCart,
  contextFromOrder,
  type UsSalesTaxContext,
} from "../../modules/us-sales-tax/context"

/**
 * Hands the US sales tax provider the data Medusa's tax inputs lack: a Stripe
 * tax code per item, and the items themselves for the separate shipping call.
 * A no-op unless Stripe Tax is enabled.
 *
 * Medusa has three workflows that calculate tax lines, each with its own hook:
 * - updateTaxLinesWorkflow: the whole cart (address changes, cart creation).
 * - upsertTaxLinesWorkflow: only what changed (add to cart, add a shipping
 *   method). Its `items` is just the changed subset, so the context is built
 *   from the full cart instead.
 * - updateOrderTaxLinesWorkflow: orders (order edits, exchanges, claims,
 *   returns, draft orders).
 */
function respondWith(build: () => UsSalesTaxContext): StepResponse<UsSalesTaxContext | undefined> {
  return new StepResponse(isUsSalesTaxEnabled(process.env) ? build() : undefined)
}

updateTaxLinesWorkflow.hooks.setTaxLineContext(async ({ cart }) =>
  respondWith(() => contextFromCart(cart))
)

upsertTaxLinesWorkflow.hooks.setTaxLineContext(async ({ cart }) =>
  respondWith(() => contextFromCart(cart))
)

updateOrderTaxLinesWorkflow.hooks.setTaxLineContext(async ({ order, items }) =>
  respondWith(() => contextFromOrder({ order, items }))
)
