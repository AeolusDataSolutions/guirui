import { MedusaError } from "@medusajs/framework/utils"

export type StripeProviderConfig = {
  id: string
  apiKey: string
  webhookSecret: string | undefined
}

/**
 * Stripe payment provider settings per account. Ids map to payment provider
 * ids "pp_stripe_<id>" (see src/scripts/payment-providers.ts), so changing
 * them changes the region wiring and the webhook paths.
 */
export function stripeProviderConfigs(env: NodeJS.ProcessEnv): StripeProviderConfig[] {
  const candidates: Array<Omit<StripeProviderConfig, "apiKey"> & { apiKey: string | undefined }> = [
    {
      id: "stripe",
      apiKey: env.STRIPE_API_KEY,
      webhookSecret: env.STRIPE_WEBHOOK_SECRET,
    },
    {
      id: "stripe-ca",
      apiKey: env.STRIPE_CA_API_KEY,
      webhookSecret: env.STRIPE_CA_WEBHOOK_SECRET,
    },
  ]
  const configs = candidates.filter((config): config is StripeProviderConfig => Boolean(config.apiKey))

  if (!configs.length) {
    return []
  }

  if (env.STRIPE_API_KEY && !env.STRIPE_WEBHOOK_SECRET) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "STRIPE_WEBHOOK_SECRET is required when STRIPE_API_KEY is configured."
    )
  }

  const canadaStripeKey = env.STRIPE_CA_API_KEY
  const canadaStripeMode = env.STRIPE_CA_MODE
  if (canadaStripeKey && !env.STRIPE_CA_WEBHOOK_SECRET) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "STRIPE_CA_WEBHOOK_SECRET is required when STRIPE_CA_API_KEY is configured."
    )
  }
  if (
    canadaStripeKey &&
    canadaStripeMode &&
    !["sk", "rk"].some((prefix) => canadaStripeKey.startsWith(`${prefix}_${canadaStripeMode}_`))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The Canadian Stripe API key must match the deployment's Stripe mode."
    )
  }

  return configs
}

export function stripePaymentModuleProviders(env: NodeJS.ProcessEnv) {
  return stripeProviderConfigs(env).map(({ id, apiKey, webhookSecret }) => ({
    resolve: "@medusajs/payment-stripe",
    id,
    options: {
      apiKey,
      webhookSecret,
      automaticPaymentMethods: true,
      capture: true,
    },
  }))
}
