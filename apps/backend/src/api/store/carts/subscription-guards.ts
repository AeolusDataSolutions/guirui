import { authenticate } from "@medusajs/framework/http"
import type { AuthenticatedMedusaRequest, MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { assertEnrollment, assertInitializedSubscriptionProvider, assertSubscriptionProvider, enrollmentCart, expectedSubscriptionProviderId, hasSubscription } from "../../../workflows/retail-subscriptions/enrollment"
import { ensureSubscriptionAccountHolder } from "../../../workflows/retail-subscriptions/attach-guest-customer"
import { assertGuestPaymentMethodIsThisPayment } from "../../../workflows/retail-subscriptions/guest-payment-method"

async function guardCart(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction, isSubmit: boolean) {
  const cart = await enrollmentCart(req.scope, { id: req.params.id })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  const customerId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
  if (isSubmit && cart.completed_at) {
    const ownsCompletedCart = Boolean(customerId) && cart.customer_id === customerId
    const linkedGuestReplay = !customerId && !!cart.customer_id
    if (!ownsCompletedCart && !linkedGuestReplay) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
    const ownerId = customerId ?? cart.customer_id
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: subscriptions } = await query.graph({ entity: "subscription", fields: ["id", "status"], filters: { cart_id: cart.id, customer_id: ownerId } })
    const subscription = subscriptions[0]
    if (subscription) {
      const { data: cartLinks } = await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: cart.id } })
      const orderId = cartLinks[0]?.order_id
      const { data: links } = orderId ? await query.graph({ entity: "subscription_order", fields: ["order_id"], filters: { subscription_id: subscription.id, order_id: orderId } }) : { data: [] }
      if (links.length) { res.status(200).json({ type: "order", order: { id: orderId }, subscription }); return }
    }
  }
  // An anonymous submitter on a linked cart — including one the payment
  // webhook already completed, which the plugin subscribes with
  // allow_completed — needs the Stripe account holder ensured here too:
  // initiation created none for anonymous callers.
  if (isSubmit && !customerId && cart.customer_id) {
    const providerId = expectedSubscriptionProviderId(cart.shipping_address?.country_code)
    if (providerId) await ensureSubscriptionAccountHolder(req.scope, { customerId: cart.customer_id, providerId })
  }
  await assertEnrollment(req.scope, cart, customerId, isSubmit, { allowGuest: !isSubmit, allowLinkedCustomer: true, allowCompletedLinkedGuest: isSubmit })
  if (isSubmit) {
    assertInitializedSubscriptionProvider(cart)
    // The plugin falls back to the customer's newest saved card when the
    // session names none; for guest records pin it to this payment's card.
    await assertGuestPaymentMethodIsThisPayment(req.scope, cart)
  }
  next()
}

async function guardPayment(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart_payment_collection", fields: ["cart_id"], filters: { payment_collection_id: req.params.id } })
  const cart = data[0]?.cart_id ? await enrollmentCart(req.scope, { id: data[0].cart_id }) : undefined
  if (cart && hasSubscription(cart)) {
    const actorId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
    await assertEnrollment(req.scope, cart, actorId, true, { allowLinkedCustomer: true })
    assertSubscriptionProvider(cart, (req.body as { provider_id?: string })?.provider_id)
    // Initiation only creates the Stripe account holder for authenticated
    // callers, so a linked-guest cart needs one ensured before initiation
    // attaches the Stripe customer to the PaymentIntent.
    if (!actorId && cart.customer_id) {
      const providerId = expectedSubscriptionProviderId(cart.shipping_address?.country_code)
      if (providerId) await ensureSubscriptionAccountHolder(req.scope, { customerId: cart.customer_id, providerId })
    }
  }
  next()
}

const customer = authenticate("customer", ["session", "bearer"])
// Guests may price their own cart and submit a cart already linked to a
// customer record; signed-in callers must still own the cart (see guards).
const guestCustomer = authenticate("customer", ["session", "bearer"], {
  allowUnauthenticated: true,
})
export const subscriptionGuardMiddlewares: MiddlewareRoute[] = [
  { matcher: "/store/carts/:id/retail-subscription-shipping-quote", method: "GET", middlewares: [guestCustomer] },
  { matcher: "/store/carts/:id/subscribe", method: "POST", middlewares: [guestCustomer, (req, res, next) => guardCart(req, res, next, true)] },
  { matcher: "/store/carts/:id/attach-subscription-customer", method: "POST", middlewares: [guestCustomer] },
  { matcher: "/store/carts/:id/sync-subscription-pricing", method: "POST", middlewares: [guestCustomer, (req, res, next) => guardCart(req, res, next, false)] },
  { matcher: "/store/payment-collections/:id/payment-sessions", method: "POST", middlewares: [authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }), guardPayment] },
  { matcher: "/store/customers/me/subscriptions/:id/cancel", method: "POST", middlewares: [customer] },
]
