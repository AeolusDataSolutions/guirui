import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { Logger } from "@medusajs/framework/types"
import {
  createReturnReasonsWorkflow,
  createShippingOptionsWorkflow,
} from "@medusajs/medusa/core-flows"

export type ReturnReasonDefinition = {
  value: string
  label: string
  description: string
}

/** Reasons a customer can pick when requesting a return. Values are stable keys. */
export const RETURN_REASONS: ReturnReasonDefinition[] = [
  {
    value: "damaged",
    label: "Damaged or leaking",
    description: "The item arrived broken, dented or leaking.",
  },
  {
    value: "wrong_item",
    label: "Wrong item",
    description: "We sent something other than what you ordered.",
  },
  {
    value: "lost",
    label: "Lost in transit",
    description: "The package never arrived.",
  },
  {
    value: "unopened",
    label: "Unopened, changed my mind",
    description: "The item is unopened and you no longer want it.",
  },
  {
    value: "other",
    label: "Other",
    description: "Something else. Add a note so we can help.",
  },
]

export const RETURN_SHIPPING_OPTION_NAME = "Return by mail (you arrange postage)"

export const RETURN_SHIPPING_TYPE = {
  label: "Return by mail",
  description: "You arrange and pay return postage.",
  code: "return-mail",
}

const STOCK_LOCATION_NAME = "North America Warehouse"
const MANUAL_PROVIDER_ID = "manual_manual"

export type ShippingOptionCandidate = {
  id: string
  name: string
  service_zone_id?: string | null
  rules?: { attribute: string; value?: unknown }[] | null
}

export type ZoneCandidate = {
  id: string
  geo_zones?: ({ country_code?: string | null } | null)[] | null
}

export type ReturnsSetupResult = {
  createdReasons: string[]
  createdShippingOption: boolean
}

/** Returns the reason definitions whose exact value is not in `existingValues`. */
export function missingReturnReasons(
  existingValues: string[],
): ReturnReasonDefinition[] {
  const existing = new Set(existingValues)
  return RETURN_REASONS.filter((reason) => !existing.has(reason.value))
}

/**
 * Finds the return shipping option inside one service zone. An option counts
 * when it carries an is_return = "true" rule or has the agreed name.
 */
export function findReturnShippingOption<T extends ShippingOptionCandidate>(
  options: T[],
  serviceZoneId: string,
): T | undefined {
  return options.find((option) => {
    if (option.service_zone_id !== serviceZoneId) {
      return false
    }
    if (option.name === RETURN_SHIPPING_OPTION_NAME) {
      return true
    }
    return (option.rules ?? []).some(
      (rule) => rule.attribute === "is_return" && rule.value === "true",
    )
  })
}

/** Returns the id of the first zone that covers both the US and Canada. */
export function findNorthAmericaZoneId(
  zones: ZoneCandidate[],
): string | undefined {
  const zone = zones.find((candidate) => {
    const countries = new Set(
      (candidate.geo_zones ?? []).map((geo) => geo?.country_code),
    )
    return countries.has("us") && countries.has("ca")
  })
  return zone?.id
}

async function ensureReturnReasons(
  container: MedusaContainer,
  logger: Logger,
): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: existing } = await query.graph({
    entity: "return_reason",
    fields: ["value"],
  })

  const missing = missingReturnReasons(existing.map((reason) => reason.value))
  if (missing.length === 0) {
    logger.info("Return reasons already set up.")
    return []
  }

  await createReturnReasonsWorkflow(container).run({
    input: { data: missing },
  })
  logger.info(`Created return reasons: ${missing.map((r) => r.value).join(", ")}`)
  return missing.map((reason) => reason.value)
}

async function ensureReturnShippingOption(
  container: MedusaContainer,
  logger: Logger,
): Promise<boolean> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "name",
      "fulfillment_sets.id",
      "fulfillment_sets.service_zones.id",
      "fulfillment_sets.service_zones.geo_zones.country_code",
    ],
    filters: { name: STOCK_LOCATION_NAME },
  })
  const stockLocation = stockLocations[0]
  if (!stockLocation) {
    logger.warn(
      `Stock location "${STOCK_LOCATION_NAME}" not found. Skipping return shipping option.`,
    )
    return false
  }

  const zones = (stockLocation.fulfillment_sets ?? []).flatMap(
    (set) => set?.service_zones ?? [],
  ) as ZoneCandidate[]
  const zoneId = findNorthAmericaZoneId(zones)
  if (!zoneId) {
    logger.warn(
      "No US and Canada service zone found on the warehouse fulfillment set. Skipping return shipping option.",
    )
    return false
  }

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id", "type"],
  })
  const profile =
    profiles.find((p) => p.type === "default") ?? profiles[0]
  if (!profile) {
    logger.warn("No shipping profile found. Skipping return shipping option.")
    return false
  }

  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "service_zone_id",
      "rules.attribute",
      "rules.value",
    ],
  })
  if (findReturnShippingOption(options, zoneId)) {
    logger.info("Return shipping option already set up.")
    return false
  }

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: RETURN_SHIPPING_OPTION_NAME,
        price_type: "flat",
        provider_id: MANUAL_PROVIDER_ID,
        service_zone_id: zoneId,
        shipping_profile_id: profile.id,
        type: RETURN_SHIPPING_TYPE,
        prices: [
          { currency_code: "usd", amount: 0 },
          { currency_code: "cad", amount: 0 },
        ],
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" },
          { attribute: "is_return", value: "true", operator: "eq" },
        ],
      },
    ],
  })
  logger.info(`Created return shipping option "${RETURN_SHIPPING_OPTION_NAME}".`)
  return true
}

/**
 * Creates the return reasons and the return-by-mail shipping option when they
 * are missing. Safe to run repeatedly: a second run creates nothing.
 */
export async function setupReturns(
  container: MedusaContainer,
): Promise<ReturnsSetupResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const createdReasons = await ensureReturnReasons(container, logger)
  const createdShippingOption = await ensureReturnShippingOption(
    container,
    logger,
  )

  return { createdReasons, createdShippingOption }
}
