import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { STANDING_ORDER_MODULE } from "../modules/standing-order"
import type StandingOrderModuleService from "../modules/standing-order/service"
import { CANADA_STRIPE_CARD_PROVIDER } from "./payment-providers"

const refuse = (message: string): never => {
  throw new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
}

/**
 * Run after both checkout apps have been deployed with the matching Stripe.js
 * key and Stripe is delivering events to /hooks/payment/stripe_stripe-ca.
 */
export default async function enableCanadaStripe({ container }: ExecArgs): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const paymentProvider = CANADA_STRIPE_CARD_PROVIDER

  const { data: [provider] } = await query.graph({
    entity: "payment_provider",
    fields: ["id", "is_enabled"],
    filters: { id: paymentProvider },
  })
  if (!provider?.is_enabled) {
    refuse("Configure the Canadian Stripe provider before enabling it for checkout.")
  }

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "countries.iso_2", "payment_providers.id"],
    filters: { currency_code: "cad" },
  })
  const canadianRegions = regions.filter(
    ({ countries }) => countries?.length === 1 && countries[0]?.iso_2 === "ca",
  )
  if (canadianRegions.length !== 1) {
    refuse("Expected exactly one CAD region for Canada.")
  }
  const [region] = canadianRegions

  if (region.payment_providers?.length === 1 && region.payment_providers[0]?.id === paymentProvider) {
    logger.info("Canada already uses its own Stripe provider.")
    return
  }

  const stripe = process.env.STRIPE_CA_API_KEY
  if (!stripe || stripe === process.env.STRIPE_API_KEY) {
    refuse("Canada must have its own Stripe API key.")
  }
  const response = await fetch("https://api.stripe.com/v1/account", {
    headers: { Authorization: `Bearer ${stripe}` },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    refuse("Could not verify the Canadian Stripe account.")
  }
  const account = await response.json() as {
    country?: string
    charges_enabled?: boolean
    payouts_enabled?: boolean
  }
  if (account.country !== "CA") {
    refuse("The Canadian Stripe key must belong to an account based in Canada.")
  }
  if (/^[rs]k_live_/.test(stripe ?? "") && !(account.charges_enabled && account.payouts_enabled)) {
    refuse("Live charges and payouts must be enabled before switching Canada checkout.")
  }

  const standingOrders: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const oldStandingOrders = await standingOrders.listStandingOrders(
    { region_id: region.id, status: ["active", "paused"], provider_id: { $ne: paymentProvider } },
    { select: ["id"], take: 1 },
  )
  const { data: subscriptions } = await query.graph({
    entity: "subscription",
    fields: ["status", "shipping_address", "payment_context"],
    filters: { status: ["active", "paused", "past_due"] },
  })
  const hasOldSubscription = subscriptions.some(({ shipping_address, payment_context }) => {
    const address = shipping_address as { country_code?: string } | null
    const context = payment_context as { payment_provider_id?: string } | null
    return address?.country_code?.toLowerCase() === "ca" && context?.payment_provider_id !== paymentProvider
  })
  if (oldStandingOrders.length || hasOldSubscription) {
    refuse("Move existing Canadian recurring payments to the new account before switching checkout.")
  }

  await updateRegionsWorkflow(container).run({
    input: {
      selector: { id: region.id },
      update: { payment_providers: [paymentProvider] },
    },
  })
  logger.info("Canada checkout now uses its own Stripe provider.")
}
