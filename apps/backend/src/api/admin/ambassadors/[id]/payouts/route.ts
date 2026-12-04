import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { AdminCreateAmbassadorPayoutType } from "../../../../../modules/ambassador/utils/validators"
import { toNumber } from "../../../../../utils/ambassador-report"
import { recordAmbassadorPayoutWorkflow } from "../../../../../workflows/ambassador/record-ambassador-payout"

export const POST = async (
  req: MedusaRequest<AdminCreateAmbassadorPayoutType>,
  res: MedusaResponse
) => {
  const { result } = await recordAmbassadorPayoutWorkflow(req.scope).run({
    input: { ambassador_id: req.params.id, ...req.validatedBody },
  })
  res.status(201).json({
    payout: {
      id: result.id,
      ambassador_id: result.ambassador_id,
      period: result.period,
      amount: toNumber(result.amount as unknown as number),
      currency_code: result.currency_code,
      paid_at: result.paid_at,
      reference: result.reference ?? null,
    },
  })
}
