import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { updatePromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import type AmbassadorModuleService from "../../modules/ambassador/service"
import type { AmbassadorStatus } from "../../modules/ambassador/utils/constants"

export type UpdateAmbassadorInput = {
  id: string
  notes?: string | null
  payout_email?: string | null
  status?: AmbassadorStatus
}

type AmbassadorSnapshot = {
  id: string
  notes: string | null
  payout_email: string | null
  status: AmbassadorStatus
  promotion_id: string
}

export const loadAmbassadorStep = createStep(
  "load-ambassador",
  async (input: { id: string }, { container }) => {
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    // Throws a 404 for an unknown id.
    const ambassador = await service.retrieveAmbassador(input.id)
    return new StepResponse<AmbassadorSnapshot>({
      id: ambassador.id,
      notes: ambassador.notes ?? null,
      payout_email: ambassador.payout_email ?? null,
      status: ambassador.status,
      promotion_id: ambassador.promotion_id,
    })
  }
)

export const updateAmbassadorRecordStep = createStep(
  "update-ambassador-record",
  async (
    input: { update: UpdateAmbassadorInput; previous: AmbassadorSnapshot },
    { container }
  ) => {
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    const { id, ...fields } = input.update
    const updated = await service.updateAmbassadors({ id, ...fields })
    return new StepResponse(updated, input.previous)
  },
  async (previous: AmbassadorSnapshot | undefined, { container }) => {
    if (!previous) {
      return
    }
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    await service.updateAmbassadors({
      id: previous.id,
      notes: previous.notes,
      payout_email: previous.payout_email,
      status: previous.status,
    })
  }
)

/**
 * Updates notes, payout email or status. Ending an ambassador turns their
 * promotion inactive so the code stops working; making them active again turns
 * it back on.
 */
export const updateAmbassadorWorkflow = createWorkflow(
  "update-ambassador",
  function (input: UpdateAmbassadorInput) {
    const previous = loadAmbassadorStep({ id: input.id })
    const ambassador = updateAmbassadorRecordStep({ update: input, previous })

    const promotionStatus = transform({ input, previous }, ({ input, previous }) =>
      input.status && input.status !== previous.status
        ? {
            changed: true,
            data: [
              {
                id: previous.promotion_id,
                status: input.status === "ended" ? ("inactive" as const) : ("active" as const),
              },
            ],
          }
        : { changed: false, data: [] }
    )

    when({ promotionStatus }, ({ promotionStatus }) => promotionStatus.changed).then(() => {
      updatePromotionsWorkflow.runAsStep({
        input: {
          promotionsData: promotionStatus.data,
        },
      })
    })

    return new WorkflowResponse(ambassador)
  }
)
