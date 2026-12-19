import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createOrderShipmentWorkflow, markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import { dispatchServiceEmail } from "../email/dispatch"
import type { ChitChatsClient } from "../modules/chit-chats/client"
import { readChitChatsConfig } from "../modules/chit-chats/config"
import { createChitChatsClient } from "../modules/chit-chats/runtime"
import { parcelState } from "../modules/chit-chats/statuses"
import { CHIT_CHATS_PROVIDER_ID } from "../modules/chit-chats/types"
import { buildShipmentProblemNotice, type ProblemShipment } from "../utils/staff-notices"

const PAGE_SIZE = 100
const DAY_MS = 86_400_000
/** Stops asking about a parcel whose final status never came. */
const CHECK_FOR_DAYS = 90

type StoredLabel = { tracking_number?: string | null; tracking_url?: string | null; label_url?: string | null }

type OpenFulfillment = Omit<ProblemShipment, "labels"> & {
  labels?: (StoredLabel | null)[] | null
  shipped_at?: string | Date | null
  data?: { chit_chats_shipment_id?: unknown } | null
  items?: ({ line_item_id?: string | null; quantity: number } | null)[] | null
}

/**
 * Chit Chats has no webhook, so this asks it about every open label. Medusa's
 * own workflows record the change, so emails and the order page follow as if
 * staff had clicked. A parcel that fails is tried again on the next run.
 */
export default async function chitChatsStatusJob(container: MedusaContainer): Promise<void> {
  if (!readChitChatsConfig().enabled) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const client = createChitChatsClient()

  for (const fulfillment of await openFulfillments(container)) {
    try {
      await applyStatus(container, client, fulfillment)
    } catch (error) {
      logger.error(`[Chit Chats] Could not update fulfillment ${fulfillment.id}; it will be tried again: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

/** Read in full first: marking one delivered would shift the pages. */
async function openFulfillments(container: MedusaContainer): Promise<OpenFulfillment[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const open: OpenFulfillment[] = []
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const { data } = await query.graph({
      entity: "fulfillment",
      fields: [
        "id",
        "shipped_at",
        "data",
        "items.line_item_id",
        "items.quantity",
        "labels.tracking_number",
        "labels.tracking_url",
        "labels.label_url",
        "order.id",
        "order.display_id",
        "order.order_code.code",
        "order.email",
      ],
      filters: {
        provider_id: CHIT_CHATS_PROVIDER_ID,
        canceled_at: null,
        delivered_at: null,
        created_at: { $gte: new Date(Date.now() - CHECK_FOR_DAYS * DAY_MS) },
      } as Record<string, unknown>,
      pagination: { take: PAGE_SIZE, skip, order: { id: "ASC" } },
    })
    open.push(...(data as unknown as OpenFulfillment[]))
    if (data.length < PAGE_SIZE) return open
  }
}

async function applyStatus(
  container: MedusaContainer,
  client: Pick<ChitChatsClient, "getShipment">,
  fulfillment: OpenFulfillment,
): Promise<void> {
  const shipmentId = fulfillment.data?.chit_chats_shipment_id
  const orderId = fulfillment.order?.id
  if (typeof shipmentId !== "string" || !shipmentId || !orderId) return

  const state = parcelState((await client.getShipment(shipmentId)).status)
  if (state === "problem") {
    await dispatchServiceEmail(buildShipmentProblemNotice(fulfillment), container)
    return
  }
  if (state === null) return

  if (!fulfillment.shipped_at) {
    await createOrderShipmentWorkflow(container).run({
      input: {
        order_id: orderId,
        fulfillment_id: fulfillment.id,
        items: (fulfillment.items ?? []).flatMap((item) =>
          item?.line_item_id ? [{ id: item.line_item_id, quantity: item.quantity }] : [],
        ),
        // Medusa replaces the stored labels with these, so leaving them out loses the tracking.
        labels: (fulfillment.labels ?? []).flatMap((label) =>
          label
            ? [{
                tracking_number: label.tracking_number ?? "",
                tracking_url: label.tracking_url ?? "",
                label_url: label.label_url ?? "",
              }]
            : [],
        ),
        // "On its way" is stale once the parcel has arrived.
        no_notification: state === "delivered",
      },
    })
  }
  if (state === "delivered") {
    await markOrderFulfillmentAsDeliveredWorkflow(container).run({
      input: { orderId, fulfillmentId: fulfillment.id },
    })
  }
}

export const config = { name: "chit-chats-status", schedule: "20 * * * *" }
