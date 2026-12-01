import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { productInput } from "../scripts/retail-lineup-v3"
import {
  SAMPLE_BOX,
  SAMPLE_BOX_HANDLE,
  SAMPLE_BOX_STOCK,
} from "../scripts/wholesale-sample-box"
import { isWholesaleChannel } from "../utils/wholesale"

const STOCK_LOCATION_NAME = "North America Warehouse"

/**
 * Release 2026-12-05: one free sample box per business in the wholesale catalog. A
 * product that already exists is left alone; a rerun only adds missing stock.
 */
export default async function releaseWholesaleSampleBox({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: channels }, { data: profiles }, { data: locations }] = await Promise.all([
    query.graph({ entity: "sales_channel", fields: ["id", "metadata"] }),
    query.graph({ entity: "shipping_profile", fields: ["id"], filters: { type: "default" } }),
    query.graph({
      entity: "stock_location", fields: ["id"], filters: { name: STOCK_LOCATION_NAME },
    }),
  ])
  const channel = channels.find(isWholesaleChannel)
  const [profile] = profiles
  const [location] = locations
  if (!channel || !profile || !location) {
    logger.warn(
      "Wholesale sample box: the wholesale channel, shipping profile or warehouse is missing, nothing to do.",
    )
    return
  }

  const readProduct = async () =>
    (
      await query.graph({
        entity: "product",
        fields: ["id", "variants.inventory_items.inventory_item_id"],
        filters: { handle: SAMPLE_BOX_HANDLE },
      })
    ).data[0]

  const existed = Boolean(await readProduct())
  if (!existed) {
    await createProductsWorkflow(container).run({
      input: { products: [productInput(SAMPLE_BOX, channel.id, profile.id)] },
    })
  }

  const product = await readProduct()
  const inventoryItemIds = (product.variants ?? []).flatMap((variant) =>
    (variant?.inventory_items ?? []).flatMap((link) =>
      link?.inventory_item_id ? [link.inventory_item_id] : [],
    ),
  )
  const { data: levels } = await query.graph({
    entity: "inventory_level",
    fields: ["inventory_item_id"],
    filters: { location_id: location.id, inventory_item_id: inventoryItemIds },
  })
  const stocked = new Set(levels.map(({ inventory_item_id }) => inventory_item_id))
  const unstocked = inventoryItemIds.filter((id) => !stocked.has(id))
  if (unstocked.length > 0) {
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: unstocked.map((inventory_item_id) => ({
          inventory_item_id,
          location_id: location.id,
          stocked_quantity: SAMPLE_BOX_STOCK,
        })),
      },
    })
  }

  logger.info(
    `Wholesale sample box: ${existed ? "already existed" : "created"}, ${unstocked.length} variants stocked with ${SAMPLE_BOX_STOCK}.`,
  )
}
