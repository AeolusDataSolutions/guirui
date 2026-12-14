import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, QueryContext } from "@medusajs/framework/utils"
import { resolveRetailRenewalShipping } from "../../utils/retail-renewal-shipping"
import { retailSubscriptionSkus, starterRefillSkus } from "../../utils/retail-subscription-skus"
import { isMixedSubscriptionCart, planMixedSubscriptionCart, type SubscriptionCart } from "../mixed-subscription-checkout/plan"

type CartItem = { quantity?: number; metadata?: Record<string, unknown>; variant?: { id?: string; sku?: string; product?: { id?: string } } }
type Cart = { id: string; customer_id?: string; completed_at?: string; region_id?: string; sales_channel_id?: string; currency_code?: string; shipping_address?: { country_code?: string; province?: string; city?: string; postal_code?: string }; payment_collection?: { payment_sessions?: { id?: string; provider_id?: string; data?: Record<string, unknown> }[] }; items?: CartItem[] }

export async function enrollmentCart(container: MedusaContainer, filters: Record<string, unknown>): Promise<Cart | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "customer_id", "completed_at", "region_id", "sales_channel_id", "currency_code", "shipping_address.country_code", "shipping_address.province", "shipping_address.city", "shipping_address.postal_code", "payment_collection.payment_sessions.id", "payment_collection.payment_sessions.provider_id", "payment_collection.payment_sessions.data", "items.quantity", "items.metadata", "items.variant.id", "items.variant.sku", "items.variant.product.id"],
    filters,
  })
  return data[0] as Cart | undefined
}

export function hasSubscription(cart: Cart): boolean {
  return (cart.items ?? []).some((item) => item.metadata?.is_subscription === true || item.metadata?.is_subscription === "true")
}

export async function assertEnrollment(container: MedusaContainer, cart: Cart, customerId: string | undefined, requireShipping: boolean, options: { allowGuest?: boolean; allowLinkedCustomer?: boolean; allowCompletedLinkedGuest?: boolean } = {}) {
  const invalid = (message: string): never => { throw new MedusaError(MedusaError.Types.INVALID_DATA, message) }
  // Pricing a cart is safe: it only rewrites that cart's own discount and
  // reports two booleans. Guest carts are often already linked to a customer
  // record created from the email typed at checkout, so "guest" means an
  // anonymous caller, not a cart without a customer. Enrolling stays strict
  // about identity consistency: an anonymous caller may only proceed on a
  // cart already linked to a customer, and a signed-in caller must match it.
  const ownsCart = Boolean(customerId) && cart.customer_id === customerId
  const guestPricing = options.allowGuest && !customerId && !cart.completed_at
  const linkedGuest = options.allowLinkedCustomer && !customerId && !!cart.customer_id && (!cart.completed_at || options.allowCompletedLinkedGuest)
  if (!ownsCart && !guestPricing && !linkedGuest) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  }
  if (process.env.SUBSCRIPTION_ENROLLMENT_ENABLED !== "true") invalid("Subscription enrollment is unavailable")
  const allowed = (process.env.SUBSCRIPTION_ENROLLMENT_COUNTRIES ?? "").split(",").map((country) => country.trim().toLowerCase()).filter(Boolean)
  if (!allowed.length) invalid("Subscription enrollment is unavailable")
  const country = cart.shipping_address?.country_code?.toLowerCase()
  if ((requireShipping && !country) || (country && !allowed.includes(country))) invalid("Subscription shipping country is unavailable")
  const items = (cart.items ?? []).filter((item) => item.metadata?.is_subscription === true || item.metadata?.is_subscription === "true")
  if (items.length !== 1 || cart.items?.length !== 1) invalid("Subscription checkout requires one eligible item")
  const variant = items[0].variant
  if (!variant?.id || !variant.product?.id || !retailSubscriptionSkus.has(variant.sku ?? "")) invalid("Subscription product is unavailable")
  if (process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED === "true" && (starterRefillSkus[variant?.sku ?? ""] || ["GR-CM-R30", "GR-HJ-R30"].includes(variant?.sku ?? "")) && Number(items[0].quantity) !== 1) invalid("Subscription checkout requires quantity 1")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: regions } = await query.graph({ entity: "region", fields: ["id", "currency_code", "countries.iso_2"], filters: { id: cart.region_id } })
  const region = regions[0]
  if (country && !region?.countries?.some((entry) => entry?.iso_2?.toLowerCase() === country)) invalid("Shipping country does not match cart region")
  let offerVariantId = variant?.id
  const refillSku = starterRefillSkus[variant?.sku ?? ""]
  if (refillSku) {
    // Remain closed until renewal shipping and checkout quotes are deployed together.
    if (process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED !== "true") invalid("Subscription product is unavailable")
    const { data: refills } = await query.graph({ entity: "product_variant", fields: ["id", "sku", "product.id"], filters: { sku: [refillSku] } })
    if (refills.length !== 1 || refills[0].product?.id !== variant?.product?.id) invalid("Subscription refill is unavailable")
    offerVariantId = refills[0].id
  }
  const { data: offers } = await query.graph({ entity: "plan_offer", fields: ["id", "allowed_frequencies", "discount_per_frequency"], filters: { scope: "variant", variant_id: offerVariantId, is_enabled: true } })
  const metadata = items[0].metadata ?? {}
  const offer = offers[0]
  if (!(offer?.allowed_frequencies as unknown as { interval: string; value: number }[] | null)?.some((frequency) => frequency.interval === metadata.frequency_interval && frequency.value === Number(metadata.frequency_value))) invalid("Subscription cadence is unavailable")
  const sku = variant?.sku ?? ""
  // Refills and starter tins renew against an enabled plan offer. Starter
  // tins resolve to their refill above. Only starter-to-refill renewals need
  // a shipping quote.
  const shipsRefill = Boolean(refillSku) || ["GR-CM-R30", "GR-HJ-R30"].includes(sku)
  if (shipsRefill || retailSubscriptionSkus.has(sku)) {
    const discounts = offer?.discount_per_frequency as unknown as { interval: string; value: number; discount_type: string; discount_value: number }[] | null
    const frequencies = offer?.allowed_frequencies as unknown as { interval: string; value: number }[] | null
    if (!frequencies?.length || frequencies.some((frequency) => {
      const discount = discounts?.find((entry) => entry.interval === frequency.interval && entry.value === frequency.value)
      return discount?.discount_type !== "percentage" || typeof discount.discount_value !== "number" || !Number.isFinite(discount.discount_value) || discount.discount_value < 0 || discount.discount_value > 100
    })) invalid("Subscription discount is unavailable")
    if (!region?.id || !region.currency_code) invalid("Subscription region is unavailable")
    const { data: priced } = await query.graph({ entity: "product_variant", fields: ["id", "calculated_price.calculated_amount"], filters: { id: [offerVariantId!] }, context: { calculated_price: QueryContext({ region_id: region!.id!, currency_code: region!.currency_code! }) } })
    const amount = (priced[0] as unknown as { calculated_price?: { calculated_amount?: unknown } } | undefined)?.calculated_price?.calculated_amount
    if (amount == null || !Number.isFinite(Number(amount)) || Number(amount) <= 0) invalid("Subscription refill price is unavailable")
    if (requireShipping && shipsRefill) {
      const discount = discounts!.find((entry) => entry.interval === metadata.frequency_interval && entry.value === Number(metadata.frequency_value))!
      return resolveRetailRenewalShipping(container, { variant_id: offerVariantId!, sales_channel_id: cart.sales_channel_id!, region_id: cart.region_id!, currency_code: region!.currency_code!, shipping_address: cart.shipping_address!, discount })
    }
  }
}

type EnrollmentOptions = { allowGuest?: boolean; allowLinkedCustomer?: boolean; allowCompletedLinkedGuest?: boolean }

/**
 * Mixed checkout keeps today's per-line enrollment rules by running
 * assertEnrollment against each subscription line on its own, after a pure
 * shape check for quantities, SKUs, region and a single payment provider.
 */
export async function assertMixedEnrollment(
  container: MedusaContainer,
  cart: Cart,
  customerId: string | undefined,
  requireShipping: boolean,
  options: EnrollmentOptions = {}
) {
  const plan = planMixedSubscriptionCart(cart as unknown as SubscriptionCart, {
    tinRefillEnabled: process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED === "true",
  })
  for (const item of plan.subscriptionItems) {
    await assertEnrollment(container, { ...cart, items: [item] } as Cart, customerId, requireShipping, options)
  }
  return plan
}

/** Uses the mixed rules only behind the flag and only for a mixed cart shape. */
export async function assertCheckoutEnrollment(
  container: MedusaContainer,
  cart: Cart,
  customerId: string | undefined,
  requireShipping: boolean,
  options: EnrollmentOptions = {}
) {
  const mixed = process.env.MIXED_SUBSCRIPTION_CHECKOUT_ENABLED === "true" && isMixedSubscriptionCart(cart as unknown as SubscriptionCart)
  if (mixed) return assertMixedEnrollment(container, cart, customerId, requireShipping, options)
  return assertEnrollment(container, cart, customerId, requireShipping, options)
}

export function expectedSubscriptionProviderId(countryCode: string | null | undefined): string | undefined {
  const country = countryCode?.toLowerCase()
  return country === "us" ? "pp_stripe_stripe" : country === "ca" ? "pp_stripe_stripe-ca" : undefined
}

export function assertSubscriptionProvider(cart: Cart, providerId?: string): void {
  const expected = expectedSubscriptionProviderId(cart.shipping_address?.country_code)
  if (!expected || providerId !== expected) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Subscription payment provider is unavailable for this country")
}

export function assertInitializedSubscriptionProvider(cart: Cart): void {
  const sessions = cart.payment_collection?.payment_sessions ?? []
  const selected = sessions.find((entry) => typeof entry.data?.payment_method === "string" && !!entry.data.payment_method) ?? sessions[0]
  assertSubscriptionProvider(cart, selected?.provider_id)
}
