import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, QueryContext } from "@medusajs/framework/utils"
import { FREE_SHIPPING_THRESHOLD, retailShippingContext } from "./retail-free-shipping"
import { isWholesaleChannel } from "./wholesale"

type Address = { country_code?: string | null; province?: string | null; city?: string | null; postal_code?: string | null }
type Input = { variant_id: string; sales_channel_id: string; region_id: string; currency_code: string; shipping_address: Address; discount: { discount_type: string; discount_value: number } }
const unavailable = (): never => { throw new MedusaError(MedusaError.Types.INVALID_DATA, "Renewal shipping is unavailable") }
const round = (n: number) => Math.round(n * 100) / 100

/** Resolve against the renewal product, address, channel, price and current rules. */
export async function resolveRetailRenewalShipping(container: MedusaContainer, input: Input) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const currency = input.currency_code?.toLowerCase()
  const threshold = FREE_SHIPPING_THRESHOLD[currency as keyof typeof FREE_SHIPPING_THRESHOLD]
  const address = input.shipping_address
  if (!threshold || !input.sales_channel_id || !input.region_id || !address?.country_code || input.discount?.discount_type !== "percentage" || !Number.isFinite(input.discount.discount_value) || input.discount.discount_value < 0 || input.discount.discount_value > 100) unavailable()
  const country = address.country_code!.trim().toLowerCase()
  if ((currency === "usd" && country !== "us") || (currency === "cad" && country !== "ca")) unavailable()
  const [{ data: variants }, { data: channels }, { data: salesChannels }, { data: regions }] = await Promise.all([
    query.graph({ entity: "product_variant", fields: ["id", "product.shipping_profile.id", "calculated_price.calculated_amount", "calculated_price.is_calculated_price_tax_inclusive"], filters: { id: [input.variant_id] }, context: { calculated_price: QueryContext({ region_id: input.region_id, currency_code: currency }) } }),
    query.graph({ entity: "sales_channel", fields: ["id", "metadata"], filters: { id: [input.sales_channel_id] } }),
    query.graph({ entity: "sales_channels", fields: ["id", "stock_locations.fulfillment_sets.id"], filters: { id: input.sales_channel_id } }),
    query.graph({ entity: "region", fields: ["id", "currency_code", "countries.iso_2"], filters: { id: [input.region_id] } }),
  ])
  if (regions[0]?.currency_code?.toLowerCase() !== currency || !regions[0]?.countries?.some((entry) => entry?.iso_2?.toLowerCase() === country)) unavailable()
  const variant = variants[0] as any
  const price = variant?.calculated_price
  const gross = Number(price?.calculated_amount)
  if (!channels.length || isWholesaleChannel(channels[0]) || !variant?.product?.shipping_profile?.id || price?.calculated_amount == null || !Number.isFinite(gross) || gross <= 0) unavailable()
  const discounted = round(gross - round(gross * input.discount.discount_value / 100))
  // Tax-inclusive prices below the threshold cannot qualify; above it, the
  // untaxed amount is unknown until tax lines are calculated, so fail closed.
  if (price.is_calculated_price_tax_inclusive && discounted >= threshold) unavailable()
  const context = { enabled_in_store: "true", is_return: "false", ...(retailShippingContext({ currency_code: currency, item_total: discounted, item_tax_total: 0 }) ?? {}) }
  const setIds = [...new Set((salesChannels[0]?.stock_locations ?? []).flatMap((location: any) => (location.fulfillment_sets ?? []).map((set: any) => set.id)).filter(Boolean))]
  if (!setIds.length) unavailable()
  const { data: options } = await query.graph({ entity: "shipping_option", fields: ["id", "name", "price_type", "shipping_profile_id", "provider.is_enabled", "type.code", "data", "rules.attribute"], filters: { fulfillment_set_id: setIds, address: { country_code: address.country_code!.trim().toLowerCase(), province_code: address.province, city: address.city, postal_expression: address.postal_code } } as any })
  const candidates = (options as any[]).filter((option) => option.shipping_profile_id === variant.product.shipping_profile.id && option.provider?.is_enabled === true && option.price_type === "flat" && ["standard", "free-standard"].includes(option.type?.code) && (option.rules ?? []).every((rule: any) => ["enabled_in_store", "is_return", "free_shipping", "wholesale_shipping_kind"].includes(rule.attribute)))
  if (!candidates.length) unavailable()
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const valid = await fulfillment.listShippingOptionsForContext({ id: candidates.map((option) => option.id), context }, { relations: ["rules"] })
  const validIds = new Set(valid.map((option) => option.id))
  const ids = candidates.filter((option) => validIds.has(option.id)).map((option) => option.id)
  if (!ids.length) unavailable()
  const { data: prices } = await query.graph({ entity: "shipping_option", fields: ["id", "calculated_price.*"], filters: { id: ids }, context: { calculated_price: QueryContext({ currency_code: currency, region_id: input.region_id }) } })
  const priced = (prices as any[]).filter((entry) => ids.includes(entry.id) && entry.calculated_price?.calculated_amount != null && Number.isFinite(Number(entry.calculated_price.calculated_amount)) && Number(entry.calculated_price.calculated_amount) >= 0).sort((a, b) => Number(a.calculated_price.calculated_amount) - Number(b.calculated_price.calculated_amount) || a.id.localeCompare(b.id))
  if (!priced.length) unavailable()
  const selected = priced[0]
  const option = candidates.find((entry) => entry.id === selected.id)!
  return { shipping_option_id: selected.id, amount: Number(selected.calculated_price.calculated_amount), currency_code: currency, name: option.name, data: option.data, is_tax_inclusive: !!selected.calculated_price.is_calculated_price_tax_inclusive }
}
