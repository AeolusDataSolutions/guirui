import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createCustomersWorkflow, updateCartWorkflow } from "@medusajs/medusa/core-flows"
import { escapeLikePattern, exactNormalizedMatches, normalizeEmail } from "../../utils/subscription-email-sign-in/email"
import { enrollmentCart, hasSubscription } from "./enrollment"

export type GuestCustomerAttachInput = {
  cartCustomerId?: string | null
  callerCustomerId?: string | null
  email?: string | null
  existingCustomerIds: string[]
}

export type GuestCustomerAttachPlan =
  | { action: "already-linked"; customerId: string }
  | { action: "link"; customerId: string }
  | { action: "create" }
  | { action: "reject-mismatch" }
  | { action: "reject-no-email" }

/**
 * Decides how a subscription cart gets its customer link. Linking only binds
 * the cart to a customer record; it grants no account access, so anonymous
 * linking by checkout email is safe while any identity ambiguity (duplicate
 * email matches, a signed-in caller that is not the linked/existing
 * customer) fails closed.
 */
export function planGuestCustomerAttach(input: GuestCustomerAttachInput): GuestCustomerAttachPlan {
  const { cartCustomerId, callerCustomerId, email, existingCustomerIds } = input
  if (existingCustomerIds.length > 1) return { action: "reject-mismatch" }
  if (cartCustomerId) {
    if (callerCustomerId && callerCustomerId !== cartCustomerId) return { action: "reject-mismatch" }
    return { action: "already-linked", customerId: cartCustomerId }
  }
  if (callerCustomerId) {
    if (existingCustomerIds.length === 1 && existingCustomerIds[0] !== callerCustomerId) return { action: "reject-mismatch" }
    return { action: "link", customerId: callerCustomerId }
  }
  if (!email) return { action: "reject-no-email" }
  if (existingCustomerIds.length === 1) return { action: "link", customerId: existingCustomerIds[0] }
  return { action: "create" }
}

type AttachCart = {
  id: string
  email?: string | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    company?: string | null
  } | null
}

type CustomerByEmail = { id: string; email?: string | null }

/**
 * Finds or creates the customer record for a subscription cart's checkout
 * email and links it to the cart, so guest carts satisfy the subscription
 * plugin's customer requirement before payment. Created customers are plain
 * records (no password or auth identity); email-code sign-in claims them
 * later once ownership is proven.
 */
export async function attachGuestCustomerToSubscriptionCart(
  container: MedusaContainer,
  { cartId, callerCustomerId }: { cartId: string; callerCustomerId?: string }
): Promise<{ customerId: string; created: boolean }> {
  const cart = await enrollmentCart(container, { id: cartId })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  if (!hasSubscription(cart)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Not a subscription cart")
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cart is already completed")

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "email", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.company"],
    filters: { id: cartId },
  })
  const attachCart = data[0] as AttachCart | undefined
  const email = attachCart?.email ? normalizeEmail(attachCart.email) : undefined

  let existingCustomerIds: string[] = []
  if (email) {
    const { data: customers } = await query.graph({
      entity: "customer",
      fields: ["id", "email"],
      filters: { email: { $ilike: escapeLikePattern(email) } },
    })
    existingCustomerIds = exactNormalizedMatches(customers as CustomerByEmail[], (customer) => customer.email, email).map((customer) => customer.id)
  }

  const plan = planGuestCustomerAttach({ cartCustomerId: cart.customer_id, callerCustomerId, email, existingCustomerIds })
  switch (plan.action) {
    case "reject-mismatch":
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
    case "reject-no-email":
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "A checkout email is required to complete a subscription purchase.")
    case "already-linked":
      return { customerId: plan.customerId, created: false }
    case "link":
      await updateCartWorkflow(container).run({ input: { id: cartId, customer_id: plan.customerId } })
      return { customerId: plan.customerId, created: false }
    case "create": {
      if (!email) throw new MedusaError(MedusaError.Types.INVALID_DATA, "A checkout email is required to complete a subscription purchase.")
      const shipping = attachCart?.shipping_address
      const { result } = await createCustomersWorkflow(container).run({
        input: {
          customersData: [
            {
              email,
              first_name: shipping?.first_name ?? undefined,
              last_name: shipping?.last_name ?? undefined,
              company_name: shipping?.company ?? undefined,
              has_account: false,
            },
          ],
        },
      })
      const customerId = result[0].id
      await updateCartWorkflow(container).run({ input: { id: cartId, customer_id: customerId } })
      return { customerId, created: true }
    }
  }
}
