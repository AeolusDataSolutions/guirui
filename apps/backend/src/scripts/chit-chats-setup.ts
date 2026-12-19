import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  CHIT_CHATS_OPTION_ID,
  CHIT_CHATS_OPTION_NAME,
  CHIT_CHATS_PROVIDER_ID,
  CHIT_CHATS_TYPE_CODE,
} from "../modules/chit-chats/types"
import { findNorthAmericaZoneId, type ZoneCandidate } from "./returns-setup"

export const STOCK_LOCATION_NAME = "North America Warehouse"
export const TEA_HS_CODE = "0902109050"
export const TEA_ORIGIN_COUNTRY = "cn"

export type ChitChatsSetupResult = {
  linkedProvider: boolean
  createdOptionsForProfiles: string[]
  updatedProducts: string[]
}

export type ExistingOption = {
  provider_id?: string | null
  shipping_profile_id?: string | null
  service_zone_id?: string | null
}

export type ProductCandidate = {
  id: string
  handle?: string | null
  hs_code?: string | null
  origin_country?: string | null
}

/** Retail teas and the wholesale 1 kg bags (mist-matcha-1kg). */
const TEA_HANDLE = /-(matcha|hojicha)(-1kg)?$/

/** Profiles that have no Chit Chats option in the zone yet. */
export function profilesMissingOption(
  profileIds: readonly string[],
  options: readonly ExistingOption[],
  zoneId: string,
): string[] {
  const covered = new Set(
    options
      .filter(
        (option) =>
          option.provider_id === CHIT_CHATS_PROVIDER_ID &&
          option.service_zone_id === zoneId,
      )
      .map((option) => option.shipping_profile_id),
  )
  return profileIds.filter((id) => !covered.has(id))
}

/** What to fill in for a matcha or hojicha product. Empty when nothing is missing. */
export function teaCustomsUpdate(
  product: ProductCandidate,
): { hs_code?: string; origin_country?: string } {
  if (!TEA_HANDLE.test(product.handle ?? "")) {
    return {}
  }
  return {
    ...(product.hs_code?.trim() ? {} : { hs_code: TEA_HS_CODE }),
    ...(product.origin_country?.trim() ? {} : { origin_country: TEA_ORIGIN_COUNTRY }),
  }
}

/** The shipping option to create for one profile. Hidden from shoppers. */
export function staffOptionInput(zoneId: string, profileId: string) {
  return {
    name: CHIT_CHATS_OPTION_NAME,
    price_type: "flat" as const,
    provider_id: CHIT_CHATS_PROVIDER_ID,
    service_zone_id: zoneId,
    shipping_profile_id: profileId,
    type: {
      label: "Chit Chats",
      description: "Label bought by staff from the order page.",
      code: CHIT_CHATS_TYPE_CODE,
    },
    data: { id: CHIT_CHATS_OPTION_ID },
    prices: [
      { currency_code: "usd", amount: 0 },
      { currency_code: "cad", amount: 0 },
    ],
    rules: [{ attribute: "enabled_in_store", value: "false", operator: "eq" as const }],
  }
}

async function findWarehouse(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "fulfillment_providers.id",
      "fulfillment_sets.service_zones.id",
      "fulfillment_sets.service_zones.geo_zones.country_code",
    ],
    filters: { name: STOCK_LOCATION_NAME },
  })
  return data[0]
}

async function linkProvider(
  container: MedusaContainer,
  warehouse: { id: string; fulfillment_providers?: ({ id: string } | null)[] | null },
): Promise<boolean> {
  const linked = (warehouse.fulfillment_providers ?? []).some(
    (provider) => provider?.id === CHIT_CHATS_PROVIDER_ID,
  )
  if (linked) {
    return false
  }
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.STOCK_LOCATION]: { stock_location_id: warehouse.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: CHIT_CHATS_PROVIDER_ID },
  })
  return true
}

async function createMissingOptions(
  container: MedusaContainer,
  zoneId: string,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: profiles }, { data: options }] = await Promise.all([
    query.graph({ entity: "shipping_profile", fields: ["id"] }),
    query.graph({
      entity: "shipping_option",
      fields: ["id", "provider_id", "shipping_profile_id", "service_zone_id"],
      filters: { provider_id: CHIT_CHATS_PROVIDER_ID },
    }),
  ])
  const missing = profilesMissingOption(
    profiles.map((profile) => profile.id),
    options as ExistingOption[],
    zoneId,
  )
  if (missing.length > 0) {
    await createShippingOptionsWorkflow(container).run({
      input: missing.map((profileId) => staffOptionInput(zoneId, profileId)),
    })
  }
  return missing
}

async function fillTeaCustoms(container: MedusaContainer): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const productModule = container.resolve(Modules.PRODUCT)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "hs_code", "origin_country"],
  })
  const updated: string[] = []
  for (const product of products as ProductCandidate[]) {
    const update = teaCustomsUpdate(product)
    if (Object.keys(update).length > 0) {
      await productModule.updateProducts(product.id, update)
      updated.push(product.handle ?? product.id)
    }
  }
  return updated
}

/**
 * Prepares Chit Chats shipping: links the provider to the warehouse, creates
 * the hidden staff option for each shipping profile, and fills the customs
 * code and origin on matcha and hojicha products where they are empty.
 * Safe to run again: a second run changes nothing.
 */
export async function setupChitChats(container: MedusaContainer): Promise<ChitChatsSetupResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const updatedProducts = await fillTeaCustoms(container)
  const warehouse = await findWarehouse(container)
  const zoneId = findNorthAmericaZoneId(
    ((warehouse?.fulfillment_sets ?? []).flatMap((set) => set?.service_zones ?? [])) as ZoneCandidate[],
  )
  if (!warehouse || !zoneId) {
    logger.warn("Chit Chats: no US and Canada service zone on the warehouse. Skipping the shipping option.")
    return { linkedProvider: false, createdOptionsForProfiles: [], updatedProducts }
  }
  const linkedProvider = await linkProvider(container, warehouse)
  const createdOptionsForProfiles = await createMissingOptions(container, zoneId)
  logger.info(
    `Chit Chats: provider linked ${linkedProvider}, options created for ${createdOptionsForProfiles.length} profile(s), customs defaults set on ${updatedProducts.length} product(s).`,
  )
  return { linkedProvider, createdOptionsForProfiles, updatedProducts }
}
