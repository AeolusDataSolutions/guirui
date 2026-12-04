import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { AMBASSADOR_APPLICATION_SUBMITTED } from "../../utils/staff-notices"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import type AmbassadorModuleService from "../../modules/ambassador/service"
import type { AmbassadorCountry } from "../../modules/ambassador/utils/constants"

export type CreateAmbassadorApplicationInput = {
  name: string
  email: string
  country: AmbassadorCountry
  where_you_share: string
  message?: string
}

export const createAmbassadorApplicationStep = createStep(
  "create-ambassador-application",
  async (input: CreateAmbassadorApplicationInput, { container }) => {
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    const application = await service.createAmbassadorApplications({
      name: input.name,
      email: input.email,
      country: input.country,
      where_you_share: input.where_you_share,
      message: input.message || null,
      status: "new",
    })
    return new StepResponse(application, application.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    await service.deleteAmbassadorApplications(id)
  }
)

export const createAmbassadorApplicationWorkflow = createWorkflow(
  "create-ambassador-application",
  function (input: CreateAmbassadorApplicationInput) {
    const application = createAmbassadorApplicationStep(input)
    // The staff notice is sent by a subscriber in the worker (with retries),
    // so a mail failure can never undo the stored application.
    emitEventStep({
      eventName: AMBASSADOR_APPLICATION_SUBMITTED,
      data: transform({ application }, ({ application }) => ({ id: application.id })),
    })
    return new WorkflowResponse(application)
  }
)
