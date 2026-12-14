import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createPaymentCollectionForCartWorkflow, createPaymentSessionsWorkflow } from "@medusajs/medusa/core-flows"
import { assertCheckoutEnrollment, assertSubscriptionProvider, enrollmentCart, hasSubscription } from "./enrollment"

type CartRow = { id: string; customer_id?: string | null; email?: string | null; completed_at?: string | null }
type CustomerRow = { id: string; has_account?: boolean | null }

export type SubscriptionPaymentSessionInput = {
  cartId: string
  providerId: string
  /** The signed-in customer, when the caller authenticated. */
  actorId?: string
}

/**
 * Picks the customer whose Stripe customer backs the PaymentIntent. Only the
 * cart's own customer qualifies: the signed-in owner, or, for an anonymous
 * caller, a guest record (has_account false). A registered account's Stripe
 * customer and saved cards are never attached to a cart whose caller has not
 * proven they own that account.
 */
async function resolvePaymentCustomerId(container: MedusaContainer, cart: CartRow, actorId?: string): Promise<string> {
  if (actorId) {
    if (cart.customer_id !== actorId) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This cart belongs to another customer.")
    }
    return actorId
  }
  if (!cart.customer_id || !cart.email) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A checkout email is required to start the subscription payment.")
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "customer", fields: ["id", "has_account"], filters: { id: cart.customer_id } })
  const customer = data[0] as CustomerRow | undefined
  if (!customer) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  if (customer.has_account !== false) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Sign in to subscribe with this email")
  }
  return customer.id
}

async function findPaymentCollectionId(container: MedusaContainer, cartId: string): Promise<string | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart_payment_collection", fields: ["payment_collection_id"], filters: { cart_id: cartId } })
  return (data[0] as { payment_collection_id?: string } | undefined)?.payment_collection_id
}

/**
 * Starts the Stripe payment session for a subscription cart with the cart's
 * customer attached, so the PaymentIntent has a Stripe customer and the card
 * is saved for renewals. Medusa's own store route only passes a customer for
 * signed-in callers, which leaves guest subscriptions without a saved card.
 */
export async function initiateSubscriptionPaymentSession(container: MedusaContainer, input: SubscriptionPaymentSessionInput) {
  const { cartId, providerId, actorId } = input
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["id", "customer_id", "email", "completed_at"], filters: { id: cartId } })
  const cart = data[0] as CartRow | undefined
  const enrollment = await enrollmentCart(container, { id: cartId })
  if (!cart || !enrollment) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  if (enrollment.completed_at || cart.completed_at) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "This cart has already been completed and cannot be paid again.")
  }
  if (!hasSubscription(enrollment)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Not a subscription cart")
  if (!providerId.startsWith("pp_stripe")) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Subscriptions require a card payment provider")
  }
  assertSubscriptionProvider(enrollment, providerId)

  const customerId = await resolvePaymentCustomerId(container, cart, actorId)
  await assertCheckoutEnrollment(container, enrollment, actorId, true, { allowLinkedCustomer: true })

  let collectionId = await findPaymentCollectionId(container, cartId)
  if (!collectionId) {
    await createPaymentCollectionForCartWorkflow(container).run({ input: { cart_id: cartId } })
    collectionId = await findPaymentCollectionId(container, cartId)
  }
  if (!collectionId) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Could not create a payment collection for the cart")

  await createPaymentSessionsWorkflow(container).run({
    input: {
      payment_collection_id: collectionId,
      provider_id: providerId,
      customer_id: customerId,
      data: { setup_future_usage: "off_session" },
      context: {},
    },
  })

  const { data: collections } = await query.graph({
    entity: "payment_collection",
    fields: ["id", "currency_code", "amount", "status", "payment_sessions.*"],
    filters: { id: collectionId },
  })
  return collections[0]
}
