import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { AdminAmbassadorReportQueryType } from "../../../../modules/ambassador/utils/validators"
import { loadAmbassadorReport } from "../../../../utils/ambassador-report"

export const GET = async (
  req: MedusaRequest<unknown, AdminAmbassadorReportQueryType>,
  res: MedusaResponse
) => {
  const report = await loadAmbassadorReport(
    req.scope,
    req.validatedQuery as AdminAmbassadorReportQueryType
  )
  res.json({ report })
}
