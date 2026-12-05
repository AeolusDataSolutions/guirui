import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import type AmbassadorModuleService from "../../modules/ambassador/service"
import type { AmbassadorApplicationStatus } from "../../modules/ambassador/utils/constants"
import { AmbassadorEvents } from "../../utils/ambassador-events"

export type UpdateAmbassadorApplicationInput = {
  id: string
  status: AmbassadorApplicationStatus
  notify?: boolean
}

export const updateAmbassadorApplicationStep = createStep(
  "update-ambassador-application",
  async (input: UpdateAmbassadorApplicationInput, { container }) => {
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    // Throws a 404 for an unknown id.
    const previous = await service.retrieveAmbassadorApplication(input.id)
    const updated = await service.updateAmbassadorApplications({
      id: input.id,
      status: input.status,
    })
    return new StepResponse(
      { application: updated, previousStatus: previous.status },
      { id: previous.id, status: previous.status }
    )
  },
  async (
    previous: { id: string; status: AmbassadorApplicationStatus } | undefined,
    { container }
  ) => {
    if (!previous) {
      return
    }
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    await service.updateAmbassadorApplications(previous)
  }
)

export const updateAmbassadorApplicationWorkflow = createWorkflow(
  "update-ambassador-application",
  function (input: UpdateAmbassadorApplicationInput) {
    const result = updateAmbassadorApplicationStep(input)

    when(
      { input, result },
      ({ input, result }) =>
        input.notify !== false &&
        result.previousStatus !== input.status &&
        (input.status === "invited" || input.status === "declined")
    ).then(() => {
      emitEventStep({
        eventName: transform({ input }, ({ input }) =>
          input.status === "invited"
            ? AmbassadorEvents.ApplicationInvited
            : AmbassadorEvents.ApplicationDeclined
        ),
        data: transform({ result }, ({ result }) => ({ id: result.application.id })),
      })
    })

    return new WorkflowResponse(transform({ result }, ({ result }) => result.application))
  }
)
