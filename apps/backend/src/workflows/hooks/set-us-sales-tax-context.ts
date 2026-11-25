import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateTaxLinesWorkflow } from "@medusajs/medusa/core-flows"
import { isUsSalesTaxEnabled } from "../../modules/us-sales-tax/constants"
import { buildTaxContext } from "../../modules/us-sales-tax/context"

/**
 * Hands the US sales tax provider the data Medusa's tax inputs lack: a Stripe
 * tax code per item, and the items themselves for the separate shipping call.
 * A no-op unless Stripe Tax is enabled.
 */
updateTaxLinesWorkflow.hooks.setTaxLineContext(async ({ items }) => {
  if (!isUsSalesTaxEnabled(process.env)) {
    return new StepResponse(undefined)
  }
  return new StepResponse(buildTaxContext(items ?? []))
})
