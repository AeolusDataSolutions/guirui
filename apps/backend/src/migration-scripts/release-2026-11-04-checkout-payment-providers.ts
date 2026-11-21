import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { storePaymentProviders } from "../scripts/payment-providers"

/**
 * Checkout offered every provider the Stripe plugin registers (Bancontact,
 * BLIK, giropay, iDEAL, OXXO, PromptPay, Przelewy24) plus manual payment,
 * because regions were created with all available providers. Limit the US
 * and Canada regions to Stripe's main provider.
 */
export default async function releaseCheckoutPaymentProviders({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: providers } = await query.graph({
    entity: "payment_provider",
    fields: ["id"],
  })
  const paymentProviders = storePaymentProviders(providers.map((p) => p.id))

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "countries.iso_2"],
  })
  const storeRegions = regions.filter((r) =>
    r.countries?.some((c) => c?.iso_2 === "us" || c?.iso_2 === "ca")
  )

  for (const region of storeRegions) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: { payment_providers: paymentProviders },
      },
    })
  }

  logger.info(
    `Payment providers for ${storeRegions.map((r) => r.name).join(", ")}: ${paymentProviders.join(", ")}`
  )
}
