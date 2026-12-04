import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import type AmbassadorModuleService from "../../modules/ambassador/service"
import type { AmbassadorApplicationStatus } from "../../modules/ambassador/utils/constants"

export type UpdateAmbassadorApplicationInput = {
  id: string
  status: AmbassadorApplicationStatus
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
    return new StepResponse(updated, { id: previous.id, status: previous.status })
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
    return new WorkflowResponse(updateAmbassadorApplicationStep(input))
  }
)
