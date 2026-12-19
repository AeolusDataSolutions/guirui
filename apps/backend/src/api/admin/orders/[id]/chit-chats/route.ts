import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { readChitChatsConfig } from "../../../../../modules/chit-chats/config"
import { createChitChatsClient } from "../../../../../modules/chit-chats/runtime"
import { buildPanel, PANEL_FIELDS } from "../../../../../modules/chit-chats/panel"

/** Items still to ship and the live Chit Chats labels, for the order page widget. */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: PANEL_FIELDS,
    filters: { id: req.params.id },
  })
  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order ${req.params.id} was not found.`)
  }
  const config = readChitChatsConfig()
  const client = config.enabled ? createChitChatsClient() : null
  const chit_chats = await buildPanel({
    order,
    config,
    read: (id) => (client ? client.getShipment(id) : Promise.reject(new Error("off"))),
  })
  res.json({ chit_chats })
}
