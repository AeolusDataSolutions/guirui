import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  addShippingMethodToCartWorkflow,
  createCartWorkflow,
  listShippingOptionsForCartWithPricingWorkflow,
} from "@medusajs/medusa/core-flows"
import { isWholesaleChannel } from "../wholesale"

/**
 * Marks a cart that only measures a total and will be deleted. The prefix is
 * reserved: the store API strips it from buyer input, so a buyer cannot forge
 * or remove the mark.
 */
export const RUN_ESTIMATE_METADATA_KEY = "standing_order_run_estimate"

export type RunCartLine = { variant_id: string; quantity: number; unit: number }

export type RunCartInput = {
  customerId: string
  regionId: string
  currencyCode: string
  shippingAddress: Record<string, unknown>
  lines: readonly RunCartLine[]
  metadata?: Record<string, unknown>
}

export type RunCart = {
  id: string
  /** What the chosen shipping option costs this cart, in dollars. */
  shippingAmount: number
}

/** The id of the Wholesale sales channel. */
export async function wholesaleChannelId(container: MedusaContainer): Promise<string> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata"],
    filters: {},
  })
  const channel = data.find(isWholesaleChannel)
  if (!channel) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "The Wholesale sales channel does not exist.")
  }
  return channel.id
}

/** Removes a cart and its links. Does nothing for a cart that is already gone. */
export async function deleteRunCart(container: MedusaContainer, cartId: string): Promise<void> {
  const cart = container.resolve(Modules.CART)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  await link.delete({ [Modules.CART]: { cart_id: cartId } })
  await cart.deleteCarts([cartId])
}

/**
 * Builds a Wholesale cart for a buyer: each line at the given unit price (set
 * as a custom price, so the ladder is not applied on top), the saved address,
 * and the cheapest shipping option. It goes through Medusa's cart workflows,
 * so tax lines, stock checks and the project's cart hooks run as for any cart.
 * A cart left half built by a failure is deleted before the error is rethrown.
 * It reserves no stock and starts no payment.
 */
export async function buildRunCart(
  container: MedusaContainer,
  input: RunCartInput,
): Promise<RunCart> {
  const { result: cart } = await createCartWorkflow(container).run({
    input: {
      region_id: input.regionId,
      currency_code: input.currencyCode,
      customer_id: input.customerId,
      sales_channel_id: await wholesaleChannelId(container),
      shipping_address: input.shippingAddress as never,
      // Checkout asks for a billing address; here the saved one serves as both.
      billing_address: input.shippingAddress as never,
      items: input.lines.map(({ variant_id, quantity, unit }) => ({
        variant_id,
        quantity,
        unit_price: unit,
      })),
      metadata: input.metadata,
    },
  })

  try {
    const { result: options } = await listShippingOptionsForCartWithPricingWorkflow(
      container,
    ).run({ input: { cart_id: cart.id } })
    const priced = (options as unknown as { id: string; calculated_price?: { calculated_amount?: unknown } | null; amount?: unknown }[])
      .map((option) => ({
        id: option.id,
        amount: Number(option.calculated_price?.calculated_amount ?? option.amount),
      }))
      .filter(({ amount }) => Number.isFinite(amount))
      .sort((a, b) => a.amount - b.amount)
    const [cheapest] = priced
    if (!cheapest) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "No shipping option is available for this cart.")
    }

    await addShippingMethodToCartWorkflow(container).run({
      input: { cart_id: cart.id, options: [{ id: cheapest.id }] },
    })
    return { id: cart.id, shippingAmount: cheapest.amount }
  } catch (error) {
    await deleteRunCart(container, cart.id)
    throw error
  }
}
