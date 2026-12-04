import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { STRIPE_CARD_PROVIDER, isStripeCardProvider } from "../../scripts/payment-providers"
import { isEnabled } from "../../utils/standing-order/pricing"
import { ChangeRefused, REFUSALS } from "./change"

type AccountHolder = { id: string; provider_id: string; data: Record<string, unknown> }
type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const text = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null

/** The buyer's customer at Stripe, as Medusa keeps it, or null. */
async function accountHolderOf(container: MedusaContainer, customerId: string, providerId: string): Promise<AccountHolder | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "account_holders.*"],
    filters: { id: customerId },
  })
  const holders = (customer?.account_holders ?? []) as unknown as AccountHolder[]
  return holders.find((holder) => holder?.provider_id === providerId) ?? null
}

/** Makes the buyer a customer at Stripe, linked as checkout links one. */
async function createAccountHolder(container: MedusaContainer, customerId: string, providerId: string): Promise<AccountHolder> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "email", "first_name", "last_name", "company_name"],
    filters: { id: customerId },
  })
  const holder = (await container.resolve(Modules.PAYMENT).createAccountHolder({
    provider_id: providerId,
    context: { customer } as never,
  })) as unknown as AccountHolder
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.CUSTOMER]: { customer_id: customerId },
    [Modules.PAYMENT]: { account_holder_id: holder.id },
  })
  return holder
}

/** Whether Medusa can talk to Stripe here. In tests, only through a fake. */
async function hasCardProvider(container: MedusaContainer, providerId: string): Promise<boolean> {
  const providers = await container
    .resolve(Modules.PAYMENT)
    .listPaymentProviders({ id: [providerId], is_enabled: true })
  return providers.length > 0
}

async function cardProviderOf(container: MedusaContainer, orderId: string): Promise<string> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const { provider_id } = await service.retrieveStandingOrder(orderId)
  return isStripeCardProvider(provider_id) ? provider_id : STRIPE_CARD_PROVIDER
}

/**
 * Starts saving a new card: a Stripe SetupIntent for the buyer's Stripe
 * customer, for cards only, to be charged later without the buyer present.
 * Returns only its client secret, for the card form.
 */
export async function startCardSetup(
  container: MedusaContainer,
  customerId: string,
  orderId?: string,
): Promise<string> {
  if (!isEnabled(process.env)) {
    throw new ChangeRefused(409, REFUSALS.off)
  }
  const providerId = orderId ? await cardProviderOf(container, orderId) : STRIPE_CARD_PROVIDER
  if (!(await hasCardProvider(container, providerId))) {
    throw new ChangeRefused(409, REFUSALS.noCards)
  }
  const holder = (await accountHolderOf(container, customerId, providerId)) ?? (await createAccountHolder(container, customerId, providerId))
  const method = await container.resolve(Modules.PAYMENT).createPaymentMethods({
    provider_id: providerId,
    context: { account_holder: holder } as never,
    data: { usage: "off_session", payment_method_types: ["card"] },
  })
  const secret = isRecord(method?.data) ? text(method.data.client_secret) : null
  if (!secret) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Stripe did not return a card setup.")
  }
  return secret
}

/**
 * Charges a standing order to another of the buyer's cards from now on. The
 * card must belong to the buyer's Stripe customer and be a card. A run whose
 * payment already exists is confirmed with this card at its next try.
 */
export async function changeCard(
  container: MedusaContainer,
  input: { orderId: string; customerId: string; paymentMethodId: string },
): Promise<void> {
  const providerId = await cardProviderOf(container, input.orderId)
  const holder = await accountHolderOf(container, input.customerId, providerId)
  const methods = holder
    ? await container.resolve(Modules.PAYMENT).listPaymentMethods({
        provider_id: providerId,
        context: { account_holder: holder },
      } as never)
    : []
  const data = methods.find(({ id }) => id === input.paymentMethodId)?.data
  if (!isRecord(data) || data.type !== "card") {
    throw new ChangeRefused(400, REFUSALS.notYourCard)
  }
  const card = isRecord(data.card) ? data.card : {}
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const saved = await service.changeStandingOrder({
    id: input.orderId,
    order: {
      provider_id: providerId,
      payment_method_id: input.paymentMethodId,
      card_brand: text(card.brand),
      card_last4: text(card.last4),
    },
  })
  if (!saved) {
    throw new ChangeRefused(409, REFUSALS.canceled)
  }
}
