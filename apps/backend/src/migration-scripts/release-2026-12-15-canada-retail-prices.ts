import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { repriceCanadaRetail } from "../scripts/canada-retail-prices"

/**
 * Release 2026-12-15 (owner-approved 2026-12-10): lower the Canadian retail prices. Ceremonial Matcha tin
 * C$52 to C$45, Ceremonial refill C$39 to C$35, Ritual Preparation Set C$109 to
 * C$99. A variant is only changed while its CAD price is still the old one, so a
 * price an admin has set since is left alone. USD, price lists and wholesale
 * prices are untouched. Safe to run again.
 */
export default async function releaseCanadaRetailPrices({ container }: { container: MedusaContainer }) {
  const changed = await repriceCanadaRetail(container)
  container.resolve(ContainerRegistrationKeys.LOGGER)
    .info(`Canada retail prices: repriced ${changed.length ? changed.join(", ") : "nothing"}.`)
}
