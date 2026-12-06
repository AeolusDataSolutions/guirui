import { randomUUID } from "node:crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import type AmbassadorModuleService from "../../../../modules/ambassador/service"
import { AmbassadorEvents } from "../../../../utils/ambassador-events"
import type { StoreRequestAmbassadorStatusType } from "./validators"

/**
 * Requests a 24-hour magic-link status URL for an ambassador. Always responds
 * 200 `{ sent: true }` so callers cannot enumerate ambassador emails.
 */
export const POST = async (
  req: MedusaRequest<StoreRequestAmbassadorStatusType>,
  res: MedusaResponse
) => {
  const body = req.validatedBody

  // Honeypot: bots fill the hidden field.
  if (body.company_website?.trim()) {
    res.status(200).json({ sent: true })
    return
  }

  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)
  const [ambassador] = await service.listAmbassadors(
    { email: body.email },
    { take: 1 }
  )

  if (ambassador) {
    const eventBus = req.scope.resolve(Modules.EVENT_BUS)
    await eventBus.emit({
      name: AmbassadorEvents.StatusLinkRequested,
      data: { id: ambassador.id, requestId: randomUUID() },
    })
  }

  res.status(200).json({ sent: true })
}
