import { emitEventStep } from "@medusajs/medusa/core-flows"
import { transform, type WorkflowData } from "@medusajs/framework/workflows-sdk"
import type { WholesaleEvents } from "../../utils/wholesale"

/** Emits a wholesale company event with its id and any supplied reason. */
export function emitCompanyEvent(
  eventName: (typeof WholesaleEvents)[keyof typeof WholesaleEvents],
  companyId: WorkflowData<string>,
  reason?: string,
) {
  const data = transform({ companyId, reason }, ({ companyId, reason }) => ({
    id: companyId,
    ...(reason !== undefined && { reason }),
  }))
  emitEventStep({ eventName, data })
}
