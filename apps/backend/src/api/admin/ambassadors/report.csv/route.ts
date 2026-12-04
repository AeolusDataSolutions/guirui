import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { reportToCsv } from "../../../../modules/ambassador/utils/csv"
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
  res.setHeader("Content-Type", "text/csv; charset=utf-8")
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="ambassador-report-${report.as_of ?? report.period}.csv"`
  )
  res.send(reportToCsv(report))
}
