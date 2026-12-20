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
import { SAMPLE_BOX_HANDLE } from "./wholesale-sample-box"

export const STOCK_LOCATION_NAME = "North America Warehouse"
export const TEA_HS_CODE = "0902109050"
export const TEA_ORIGIN_COUNTRY = "cn"
/** Porcelain cups valued over US$29 per dozen. As a retail set, the chawan (a tea cup) decides the code. */
export const RITUAL_SET_HS_CODE = "6911105800"
export const RITUAL_SET_HANDLE = "ritual-preparation-set"
/** Declared value of the free sample box, which has no price. */
export const SAMPLE_BOX_CUSTOMS_VALUE = { usd: 5, cad: 7 }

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
  metadata?: Record<string, unknown> | null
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

export type CustomsUpdate = {
  hs_code?: string
  origin_country?: string
  metadata?: Record<string, unknown>
}

/** The customs data a handle should have. Only a missing value is ever filled. */
function customsDefaults(handle: string): {
  hs_code: string
  customs_value?: typeof SAMPLE_BOX_CUSTOMS_VALUE
} | null {
  if (TEA_HANDLE.test(handle)) {
    return { hs_code: TEA_HS_CODE }
  }
  if (handle === SAMPLE_BOX_HANDLE) {
    return { hs_code: TEA_HS_CODE, customs_value: SAMPLE_BOX_CUSTOMS_VALUE }
  }
  if (handle === RITUAL_SET_HANDLE) {
    return { hs_code: RITUAL_SET_HS_CODE }
  }
  return null
}

/**
 * What to fill in for a tea, the sample box or the ritual set. Empty when
 * nothing is missing; a code, origin or customs value already set is kept.
 */
export function customsUpdate(product: ProductCandidate): CustomsUpdate {
  const defaults = customsDefaults(product.handle ?? "")
  if (!defaults) {
    return {}
  }
  const needsValue =
    defaults.customs_value !== undefined && product.metadata?.customs_value == null
  return {
    ...(product.hs_code?.trim() ? {} : { hs_code: defaults.hs_code }),
    ...(product.origin_country?.trim() ? {} : { origin_country: TEA_ORIGIN_COUNTRY }),
    ...(needsValue
      ? { metadata: { ...product.metadata, customs_value: defaults.customs_value } }
      : {}),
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

/** Fills customs defaults on teas, the sample box and the ritual set. Returns the handles changed. */
export async function fillCustomsDefaults(container: MedusaContainer): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const productModule = container.resolve(Modules.PRODUCT)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "hs_code", "origin_country", "metadata"],
  })
  const updated: string[] = []
  for (const product of products as ProductCandidate[]) {
    const update = customsUpdate(product)
    if (Object.keys(update).length > 0) {
      await productModule.updateProducts(product.id, update)
      updated.push(product.handle ?? product.id)
    }
  }
  return updated
}

/**
 * Prepares Chit Chats shipping: links the provider to the warehouse, creates
 * the hidden staff option for each shipping profile, and fills empty customs
 * details on the teas, the sample box and the ritual set.
 * Safe to run again: a second run changes nothing.
 */
export async function setupChitChats(container: MedusaContainer): Promise<ChitChatsSetupResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const updatedProducts = await fillCustomsDefaults(container)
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
