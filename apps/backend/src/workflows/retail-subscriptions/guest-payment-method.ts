import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { retrieveIntent, type StripeDeps } from "../../utils/standing-order/stripe-intents"
import { CANADA_STRIPE_CARD_PROVIDER, isStripeCardProvider } from "../../scripts/payment-providers"

type Session = { id?: string; provider_id?: string; data?: Record<string, unknown> | null }
type GuardCart = { id: string; customer_id?: string | null; payment_collection?: { payment_sessions?: Session[] | null } | null }
type AccountHolder = { id: string; provider_id: string; external_id?: string | null; data?: Record<string, unknown> | null }
type CustomerRow = { id: string; has_account?: boolean | null; account_holders?: AccountHolder[] | null }
type PaymentMethod = { id?: string; data?: Record<string, unknown> | null }

const NOT_CONFIRMED = "We could not confirm the card for this subscription. Please enter your card again."
const invalid = (message: string): never => { throw new MedusaError(MedusaError.Types.INVALID_DATA, message) }

export const defaultStripeDeps = (providerId: string): StripeDeps => ({
  fetch: fetch as unknown as StripeDeps["fetch"],
  apiKey: providerId === CANADA_STRIPE_CARD_PROVIDER ? process.env.STRIPE_CA_API_KEY : process.env.STRIPE_API_KEY,
})

/**
 * The subscription plugin charges renewals to the payment method on the
 * session, and when the session carries none (the usual case before the order
 * is placed) to the newest card saved on the customer's Stripe customer. A
 * guest customer record is shared by anyone who types that email, so that
 * fallback could pick a card saved by an earlier checkout. For guest records
 * this check proves the newest saved card is the one from THIS PaymentIntent
 * (confirmed, same Stripe customer), and refuses otherwise. Registered
 * customers keep the plain fallback.
 */
export async function assertGuestPaymentMethodIsThisPayment(
  container: MedusaContainer,
  cart: GuardCart,
  deps?: StripeDeps,
): Promise<void> {
  if (!cart.customer_id) return
  const sessions = cart.payment_collection?.payment_sessions ?? []
  const session = sessions.find((entry) => typeof entry.data?.payment_method === "string" && !!entry.data.payment_method) ?? sessions[0]
  if (!session || !isStripeCardProvider(session.provider_id)) return
  if (typeof session.data?.payment_method === "string" && session.data.payment_method) return

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "has_account", "account_holders.*"],
    filters: { id: cart.customer_id },
  })
  const customer = data[0] as CustomerRow | undefined
  if (!customer || customer.has_account) return

  const providerId = session.provider_id as string
  const intentId = session.data?.id
  if (typeof intentId !== "string") return invalid(NOT_CONFIRMED)
  const holder = (customer.account_holders ?? []).find((entry) => entry.provider_id === providerId && entry.external_id)
  if (!holder) return invalid(NOT_CONFIRMED)

  const intent = await retrieveIntent(intentId, deps ?? defaultStripeDeps(providerId))
  if (!["succeeded", "requires_capture"].includes(intent.status) || !intent.paymentMethodId || intent.customerId !== holder.external_id) {
    return invalid(NOT_CONFIRMED)
  }

  const methods = (await container.resolve(Modules.PAYMENT).listPaymentMethods({
    provider_id: providerId,
    context: { account_holder: { ...holder, data: holder.data ?? {} } },
  } as never)) as PaymentMethod[]
  const created = (method: PaymentMethod) => (typeof method.data?.created === "number" ? method.data.created : 0)
  const newest = [...(methods ?? [])].filter((method) => !!method?.id).sort((a, b) => created(b) - created(a))[0]
  if (newest?.id !== intent.paymentMethodId) return invalid(NOT_CONFIRMED)
}
