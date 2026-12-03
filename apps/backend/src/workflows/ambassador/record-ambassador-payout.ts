import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import type AmbassadorModuleService from "../../modules/ambassador/service"

export type RecordAmbassadorPayoutInput = {
  ambassador_id: string
  period: string
  amount: number
  currency_code: string
  reference?: string
}

export const recordAmbassadorPayoutStep = createStep(
  "record-ambassador-payout",
  async (input: RecordAmbassadorPayoutInput, { container }) => {
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    // Throws a 404 for an unknown ambassador.
    await service.retrieveAmbassador(input.ambassador_id)
    const payout = await service.createAmbassadorPayouts({
      ambassador_id: input.ambassador_id,
      period: input.period,
      amount: input.amount,
      currency_code: input.currency_code,
      paid_at: new Date(),
      reference: input.reference ?? null,
    })
    return new StepResponse(payout, payout.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    await service.deleteAmbassadorPayouts(id)
  }
)

export const recordAmbassadorPayoutWorkflow = createWorkflow(
  "record-ambassador-payout",
  function (input: RecordAmbassadorPayoutInput) {
    return new WorkflowResponse(recordAmbassadorPayoutStep(input))
  }
)
