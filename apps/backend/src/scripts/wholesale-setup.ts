import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { CreateSalesChannelDTO } from "@medusajs/framework/types"
import {
  createApiKeysWorkflow,
  createCustomerGroupsWorkflow,
  createPriceListsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  WHOLESALE_CHANNEL_HANDLE,
  WHOLESALE_CHANNEL_NAME,
  WHOLESALE_GROUP_HANDLE,
  WHOLESALE_GROUP_NAME,
} from "../utils/wholesale"

const STOCK_LOCATION_NAME = "North America Warehouse"
export const WHOLESALE_PRICE_LIST_TITLE = "Wholesale prices"
const PRICE_LIST_DESCRIPTION =
  "Wholesale prices for approved buyers. The base price stays the retail MSRP."
const CUSTOMER_GROUP_RULE = "customer.groups.id"

export type WholesaleSetupState = {
  channel: {
    id: string
    hasPublishableKey: boolean
    hasStockLocation: boolean
  } | null
  group: { id: string; hasPriceList: boolean } | null
}

export type WholesaleSetupPlan = {
  createChannel: boolean
  createKey: boolean
  linkStockLocation: boolean
  createGroup: boolean
  createPriceList: boolean
}

export type WholesaleSetupResult = {
  salesChannelId: string
  publishableKeyId: string
  customerGroupId: string
  priceListId: string
  created: string[]
}

/** Decides which wholesale records are missing. Pure, so it is easy to test. */
export function planWholesaleSetup(
  state: WholesaleSetupState,
): WholesaleSetupPlan {
  return {
    createChannel: !state.channel,
    createKey: !state.channel?.hasPublishableKey,
    linkStockLocation: !state.channel?.hasStockLocation,
    createGroup: !state.group,
    createPriceList: !state.group?.hasPriceList,
  }
}

type Row = Record<string, any>

function hasHandle(row: Row, handle: string): boolean {
  return (row.metadata as Row | null)?.handle === handle
}

export function priceListTargetsGroup(priceList: Row, groupId: string): boolean {
  return (priceList.price_list_rules ?? []).some(
    (rule: Row) =>
      rule?.attribute === CUSTOMER_GROUP_RULE &&
      [rule.value].flat().includes(groupId),
  )
}

async function readState(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "metadata", "stock_locations.id"],
  })
  const channel = channels.find((c) => hasHandle(c, WHOLESALE_CHANNEL_HANDLE))

  let keyId: string | undefined
  if (channel) {
    const { data: keys } = await query.graph({
      entity: "api_key",
      fields: ["id", "sales_channels.id"],
      filters: { type: "publishable" },
    })
    keyId = keys.find((key) =>
      (key.sales_channels ?? []).some((sc) => sc?.id === channel.id),
    )?.id
  }

  const { data: groups } = await query.graph({
    entity: "customer_group",
    fields: ["id", "metadata"],
  })
  const group = groups.find((g) => hasHandle(g, WHOLESALE_GROUP_HANDLE))

  let priceListId: string | undefined
  if (group) {
    const { data: priceLists } = await query.graph({
      entity: "price_list",
      fields: ["id", "price_list_rules.attribute", "price_list_rules.value"],
    })
    priceListId = priceLists.find((pl) =>
      priceListTargetsGroup(pl, group.id),
    )?.id
  }

  return {
    channelId: channel?.id,
    keyId,
    groupId: group?.id,
    priceListId,
    state: {
      channel: channel
        ? {
            id: channel.id,
            hasPublishableKey: !!keyId,
            hasStockLocation: (channel.stock_locations ?? []).length > 0,
          }
        : null,
      group: group ? { id: group.id, hasPriceList: !!priceListId } : null,
    } satisfies WholesaleSetupState,
  }
}

/**
 * A new environment gets the publishable key its wholesale storefront was
 * built with. The API key module generates tokens itself and cannot set one,
 * hence the direct update (same approach as initial-data-seed).
 */
async function applyPresetToken(container: MedusaContainer, keyId: string) {
  const presetKey = process.env.WHOLESALE_PUBLISHABLE_KEY
  if (!presetKey?.startsWith("pk_")) {
    return
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  await pg("api_key")
    .where({ id: keyId })
    .update({
      token: presetKey,
      redacted: `${presetKey.slice(0, 6)}***${presetKey.slice(-3)}`,
    })
  logger.info("Wholesale publishable API key set from WHOLESALE_PUBLISHABLE_KEY.")
}

/**
 * Creates the wholesale sales channel, its publishable key, the approved
 * customer group and an empty price list for that group. Only creates what is
 * missing, so a second run changes nothing.
 */
export async function setupWholesale(
  container: MedusaContainer,
): Promise<WholesaleSetupResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const current = await readState(container)
  const plan = planWholesaleSetup(current.state)
  const created: string[] = []

  let salesChannelId = current.channelId
  if (plan.createChannel) {
    const {
      result: [channel],
    } = await createSalesChannelsWorkflow(container).run({
      input: {
        // The create DTO omits metadata, but the sales channel model stores it
        // and the workflow passes it through. Setting it at creation keeps the
        // handle and the channel in one step, so a crash cannot leave a
        // channel the next run would fail to recognise.
        salesChannelsData: [
          {
            name: WHOLESALE_CHANNEL_NAME,
            description: "Orders from approved wholesale buyers.",
            metadata: { handle: WHOLESALE_CHANNEL_HANDLE },
          } as CreateSalesChannelDTO,
        ],
      },
    })
    salesChannelId = channel.id
    created.push("channel")
    logger.info(`Created sales channel "${WHOLESALE_CHANNEL_NAME}".`)
  }

  let publishableKeyId = current.keyId
  if (plan.createKey) {
    const {
      result: [key],
    } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "Wholesale Publishable API Key",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    })
    publishableKeyId = key.id
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: { id: key.id, add: [salesChannelId!] },
    })
    await applyPresetToken(container, key.id)
    created.push("key")
    logger.info("Created the wholesale publishable API key.")
  }

  if (plan.linkStockLocation) {
    const { data: locations } = await query.graph({
      entity: "stock_location",
      fields: ["id"],
      filters: { name: STOCK_LOCATION_NAME },
    })
    if (locations[0]) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: locations[0].id, add: [salesChannelId!] },
      })
      created.push("stock_location_link")
      logger.info(`Linked the wholesale channel to "${STOCK_LOCATION_NAME}".`)
    } else {
      logger.warn(
        `Stock location "${STOCK_LOCATION_NAME}" not found. Skipping the wholesale stock location link.`,
      )
    }
  }

  let customerGroupId = current.groupId
  if (plan.createGroup) {
    const {
      result: [group],
    } = await createCustomerGroupsWorkflow(container).run({
      input: {
        customersData: [
          {
            name: WHOLESALE_GROUP_NAME,
            metadata: { handle: WHOLESALE_GROUP_HANDLE },
          },
        ],
      },
    })
    customerGroupId = group.id
    created.push("group")
    logger.info(`Created customer group "${WHOLESALE_GROUP_NAME}".`)
  }

  let priceListId = current.priceListId
  if (plan.createPriceList) {
    const {
      result: [priceList],
    } = await createPriceListsWorkflow(container).run({
      input: {
        price_lists_data: [
          {
            title: WHOLESALE_PRICE_LIST_TITLE,
            description: PRICE_LIST_DESCRIPTION,
            status: "active",
            rules: { [CUSTOMER_GROUP_RULE]: [customerGroupId!] },
            prices: [],
          },
        ],
      },
    })
    priceListId = priceList.id
    created.push("price_list")
    logger.info(`Created price list "${WHOLESALE_PRICE_LIST_TITLE}".`)
  }

  if (created.length === 0) {
    logger.info("Wholesale setup already complete.")
  }

  return {
    salesChannelId: salesChannelId!,
    publishableKeyId: publishableKeyId!,
    customerGroupId: customerGroupId!,
    priceListId: priceListId!,
    created,
  }
}
