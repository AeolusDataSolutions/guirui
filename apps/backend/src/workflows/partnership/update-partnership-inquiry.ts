import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { PARTNERSHIP_MODULE } from "../../modules/partnership"
import type PartnershipModuleService from "../../modules/partnership/service"
import type { PartnershipInquiryStatus } from "../../modules/partnership/utils/constants"

export type UpdatePartnershipInquiryInput = {
  id: string
  status: PartnershipInquiryStatus
}

export const updatePartnershipInquiryStep = createStep(
  "update-partnership-inquiry",
  async (input: UpdatePartnershipInquiryInput, { container }) => {
    const service: PartnershipModuleService = container.resolve(PARTNERSHIP_MODULE)
    // Throws a 404 for an unknown id.
    const previous = await service.retrievePartnershipInquiry(input.id)
    const updated = await service.updatePartnershipInquiries({
      id: input.id,
      status: input.status,
    })
    return new StepResponse(updated, { id: previous.id, status: previous.status })
  },
  async (
    previous: { id: string; status: PartnershipInquiryStatus } | undefined,
    { container }
  ) => {
    if (!previous) {
      return
    }
    const service: PartnershipModuleService = container.resolve(PARTNERSHIP_MODULE)
    await service.updatePartnershipInquiries(previous)
  }
)

export const updatePartnershipInquiryWorkflow = createWorkflow(
  "update-partnership-inquiry",
  function (input: UpdatePartnershipInquiryInput) {
    return new WorkflowResponse(updatePartnershipInquiryStep(input))
  }
)
