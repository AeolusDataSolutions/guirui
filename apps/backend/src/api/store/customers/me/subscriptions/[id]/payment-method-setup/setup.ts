import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { isStripeCardProvider } from "../../../../../../../scripts/payment-providers"

export type SetupSubscription = {
  id: string
  customer_id?: string | null
  payment_context?: { payment_provider_id?: string | null } | null
}

type AccountHolder = { id: string; provider_id: string; data: Record<string, unknown> }

/**
 * The Stripe provider a new card is saved to: the one the subscription already
 * renews with, so Canada and US cards never mix. Null when there is none.
 */
export function cardSetupProviderOf(subscription: SetupSubscription): string | null {
  const providerId = subscription.payment_context?.payment_provider_id
  return isStripeCardProvider(providerId) ? providerId : null
}

/** The SetupIntent client secret the card form needs, or null. */
export function clientSecretOf(method: unknown): string | null {
  const data = typeof method === "object" && method !== null ? (method as { data?: unknown }).data : undefined
  if (typeof data !== "object" || data === null) {
    return null
  }
  const secret = (data as { client_secret?: unknown }).client_secret
  return typeof secret === "string" && secret.trim() ? secret : null
}

async function accountHolderOf(container: MedusaContainer, customerId: string, providerId: string): Promise<AccountHolder | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "account_holders.*"],
    filters: { id: [customerId] },
  })
  const holders = ((data[0]?.account_holders ?? []) as unknown as AccountHolder[]).filter(Boolean)
  return holders.find((holder) => holder.provider_id === providerId) ?? null
}

/** Makes the customer a customer at Stripe for this provider, linked the way checkout links one. */
async function createAccountHolder(container: MedusaContainer, customerId: string, providerId: string): Promise<AccountHolder> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "email", "first_name", "last_name", "company_name"],
    filters: { id: [customerId] },
  })
  const holder = (await container.resolve(Modules.PAYMENT).createAccountHolder({
    provider_id: providerId,
    context: { customer: data[0] } as never,
  })) as unknown as AccountHolder
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.CUSTOMER]: { customer_id: customerId },
    [Modules.PAYMENT]: { account_holder_id: holder.id },
  })
  return holder
}

/**
 * Starts saving a card for a later off-session renewal: a Stripe SetupIntent
 * for the customer's Stripe customer on the given provider. Returns only the
 * client secret for the card form.
 */
export async function startSubscriptionCardSetup(
  container: MedusaContainer,
  input: { customerId: string; providerId: string }
): Promise<string> {
  const holder =
    (await accountHolderOf(container, input.customerId, input.providerId)) ??
    (await createAccountHolder(container, input.customerId, input.providerId))
  const method = await container.resolve(Modules.PAYMENT).createPaymentMethods({
    provider_id: input.providerId,
    context: { account_holder: holder } as never,
    data: { usage: "off_session", payment_method_types: ["card"] },
  })
  const secret = clientSecretOf(method)
  if (!secret) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Stripe did not return a card setup.")
  }
  return secret
}
