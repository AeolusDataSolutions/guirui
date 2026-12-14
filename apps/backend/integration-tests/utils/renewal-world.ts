import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "./admin"
import { buildWholesaleWorld, createCart, registerBuyer } from "./wholesale-world"
import { FakeStripe, STRIPE_CUSTOMER, STRIPE_PROVIDER, installFakeStripe } from "./fake-stripe"

const HOUR = 3_600_000

export type RenewalWorld = {
  fake: FakeStripe
  subscriptionId: string
  cycleId: string
  customerId: string
  inventoryItemId: string
  locationId: string
  /** Store headers with the buyer signed in. */
  headers: { headers: Record<string, string> }
  /** When the first renewal was due: an hour ago. */
  due: Date
}

/**
 * A signed-in buyer with a four-weekly refill subscription whose first renewal
 * fell due an hour ago, a saved card that can be told to decline, and one
 * scheduled renewal cycle. Stock is five; the card is `paymentMethod`.
 */
export async function buildRenewalWorld({ api, container, email, reference, paymentMethod = "pm_good" }: {
  api: any
  container: MedusaContainer
  email: string
  reference: string
  paymentMethod?: string
}): Promise<RenewalWorld> {
  await createAdminUser(adminHeaders, container)
  const world = await buildWholesaleWorld({ api, adminHeaders, container })
  const buyer = await registerBuyer({ api, headers: world.retail.headers, email })
  const fake = new FakeStripe()
  await installFakeStripe(container, fake, { regionId: world.regionId, customerId: buyer.customerId })
  const headers = { headers: { ...world.retail.headers.headers, Authorization: `Bearer ${buyer.token}` } }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "service_zone_id", "shipping_profile_id", "provider_id", "service_zone.fulfillment_set.location.id"],
    filters: {},
  })
  const template = options[0] as any
  const locationId = template.service_zone.fulfillment_set.location.id
  await api.post("/admin/shipping-options", {
    name: "Standard",
    service_zone_id: template.service_zone_id,
    shipping_profile_id: template.shipping_profile_id,
    provider_id: template.provider_id,
    price_type: "flat",
    type: { label: "Standard", description: "Standard", code: "standard" },
    prices: [{ currency_code: "usd", amount: 8 }],
    rules: [{ attribute: "enabled_in_store", operator: "eq", value: "true" }, { attribute: "is_return", operator: "eq", value: "false" }],
  }, adminHeaders)

  const product = (await api.post("/admin/products", {
    title: "Renewal retry matcha",
    handle: "renewal-retry-matcha",
    status: "published",
    shipping_profile_id: template.shipping_profile_id,
    sales_channels: [{ id: world.retail.channelId }],
    options: [{ title: "size", values: ["refill"] }],
    variants: [{ title: "30g refill", sku: "GR-CM-R30", manage_inventory: true, options: { size: "refill" }, prices: [{ currency_code: "usd", amount: 28 }] }],
  }, adminHeaders)).data.product
  const variantId = product.variants[0].id
  const { data: [variant] } = await query.graph({ entity: "product_variant", fields: ["inventory_items.inventory_item_id"], filters: { id: variantId } })
  const inventoryItemId = (variant as any).inventory_items[0].inventory_item_id
  await api.post(`/admin/inventory-items/${inventoryItemId}/location-levels`, { location_id: locationId, stocked_quantity: 5 }, adminHeaders)

  const cart = await createCart({ api, regionId: world.regionId, headers, email })
  await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, headers)
  const { data: [savedCart] } = await query.graph({ entity: "cart", fields: ["shipping_address.*"], filters: { id: cart.id } })

  const due = new Date(Date.now() - HOUR)
  const subscription = await (container.resolve("subscription") as any).createSubscriptions({
    reference,
    status: "active",
    customer_id: buyer.customerId,
    cart_id: cart.id,
    product_id: product.id,
    variant_id: variantId,
    frequency_interval: "week",
    frequency_value: 4,
    started_at: new Date(due.getTime() - 28 * 24 * HOUR),
    next_renewal_at: due,
    customer_snapshot: { email, full_name: "Retry Buyer" },
    product_snapshot: { product_id: product.id, product_title: product.title, variant_id: variantId, variant_title: "30g refill", sku: "GR-CM-R30", retail_renewal_shipping: 1 },
    pricing_snapshot: { discount_type: "percentage", discount_value: 10, label: "Subscription discount" },
    shipping_address: (savedCart as any).shipping_address,
    payment_context: { payment_provider_id: STRIPE_PROVIDER, payment_method_reference: paymentMethod, customer_payment_reference: STRIPE_CUSTOMER },
  })
  const cycle = await (container.resolve("renewal") as any).createRenewalCycles({ subscription_id: subscription.id, scheduled_for: due, status: "scheduled" })
  return { fake, subscriptionId: subscription.id, cycleId: cycle.id, customerId: buyer.customerId, inventoryItemId, locationId, headers, due }
}
