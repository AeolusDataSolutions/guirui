import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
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
    return new WorkflowResponse(createAmbassadorApplicationStep(input))
  }
)
