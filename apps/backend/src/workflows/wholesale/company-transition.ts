import { emitEventStep } from "@medusajs/medusa/core-flows"
import { transform, type WorkflowData } from "@medusajs/framework/workflows-sdk"
import type { WholesaleEvents } from "../../utils/wholesale"

/** Emits one wholesale company event carrying the company id. */
export function emitCompanyEvent(
  eventName: (typeof WholesaleEvents)[keyof typeof WholesaleEvents],
  companyId: WorkflowData<string>,
) {
  const data = transform({ companyId }, ({ companyId }) => ({ id: companyId }))
  emitEventStep({ eventName, data })
}
