import { emitEventStep } from "@medusajs/medusa/core-flows"
import { transform, when, type WorkflowData } from "@medusajs/framework/workflows-sdk"
import type { WholesaleEvents } from "../../utils/wholesale"
import { createHash } from "node:crypto"
import type { ModuleCompany } from "../../types"
import { decisionTimestamp } from "../../utils/wholesale-company-lookup"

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

/** Decision events carry a durable occurrence and never include private notes. */
export function emitCompanyDecision(
  eventName: (typeof WholesaleEvents)[keyof typeof WholesaleEvents],
  company: WorkflowData<ModuleCompany>,
  kind: "approved" | "rejected",
  reason?: string,
) {
  const data = transform({ company, reason }, ({ company, reason }) => {
    const decisionAt = decisionTimestamp(kind === "approved" ? company.approved_at : company.rejected_at)
    return {
      id: company.id,
      decisionAt,
      ...(reason !== undefined && { reasonDigest: createHash("sha256").update(reason).digest("hex") }),
    }
  })
  when({ data }, ({ data }) => Boolean(data.decisionAt)).then(() => {
    emitEventStep({ eventName, data })
  })
}
