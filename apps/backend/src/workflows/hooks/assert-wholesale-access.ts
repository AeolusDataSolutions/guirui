import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  decideWholesaleCartAccess,
  type GateCart,
} from "../../utils/wholesale-gate"

// WARNING: Medusa allows ONE handler per workflow hook. Calling this helper
// from the existing addToCart / updateCart / completeCart validate handlers is
// the only safe way to add the gate. Never register a second
// `*.hooks.validate(` for these workflows: the workflow throws "Cannot define
// multiple hook handlers" at boot (hook-registry.unit.spec.ts guards this).

/**
 * Requires an existing cart. For wholesale carts, the signed-in customer
 * must belong to an approved wholesale company.
 */
export async function assertWholesaleCartAccess(
  container: MedusaContainer,
  cartId: string,
): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "customer_id",
      "sales_channel.id",
      "sales_channel.metadata",
      "customer.employee.company.status",
    ],
    filters: { id: cartId },
  })

  if (!cart) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found.")
  }

  const decision = decideWholesaleCartAccess(cart as GateCart)
  if (!decision.allowed) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, decision.message)
  }
}
