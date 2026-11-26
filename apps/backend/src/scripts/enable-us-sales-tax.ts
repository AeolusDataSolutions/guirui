import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateTaxRegionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  SYSTEM_TAX_PROVIDER_ID,
  US_SALES_TAX_PROVIDER_ID,
  isUsSalesTaxEnabled,
} from "../modules/us-sales-tax/constants"

/**
 * Points the US country-level tax region at the Stripe Tax provider, or back at
 * the built-in provider with US_SALES_TAX_REVERT=true. Safe to run twice.
 *
 *   STRIPE_TAX_ENABLED=true pnpm exec medusa exec ./src/scripts/enable-us-sales-tax.ts
 *   US_SALES_TAX_REVERT=true pnpm exec medusa exec ./src/scripts/enable-us-sales-tax.ts
 *
 * Enabling needs STRIPE_TAX_ENABLED=true, so the provider is registered. Reverting
 * works with the flag on or off, and it must run BEFORE the flag is removed:
 * without the flag the provider is not registered, and a US region still
 * pointing at it fails every cart update.
 */
export default async function enableUsSalesTax({ container }: ExecArgs): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const revert = process.env.US_SALES_TAX_REVERT === "true"
  if (!revert && !isUsSalesTaxEnabled(process.env)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Refusing to enable US sales tax: set STRIPE_TAX_ENABLED=true (and STRIPE_API_KEY) so the provider is registered."
    )
  }
  const target = revert ? SYSTEM_TAX_PROVIDER_ID : US_SALES_TAX_PROVIDER_ID

  const { data: regions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code", "province_code", "provider_id"],
    filters: { country_code: "us" },
  })
  const region = regions.find((candidate) => candidate.province_code === null)
  if (!region) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "No country-level US tax region found. Create it in Admin under Settings, Tax Regions, then run this again."
    )
  }

  if (region.provider_id === target) {
    logger.info(`[us-sales-tax] US tax region ${region.id} already uses ${target}, nothing to do`)
    return
  }

  await updateTaxRegionsWorkflow(container).run({
    input: [{ id: region.id, provider_id: target }],
  })
  logger.info(
    `[us-sales-tax] US tax region ${region.id} provider changed from ${region.provider_id} to ${target}`
  )
}
