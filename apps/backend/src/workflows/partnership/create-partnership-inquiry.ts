import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { PARTNERSHIP_INQUIRY_SUBMITTED } from "../../utils/staff-notices"
import { PARTNERSHIP_MODULE } from "../../modules/partnership"
import type PartnershipModuleService from "../../modules/partnership/service"
import type {
  PartnershipAudienceReach,
  PartnershipCountry,
  PartnershipType,
} from "../../modules/partnership/utils/constants"

export type CreatePartnershipInquiryInput = {
  name: string
  email: string
  organization: string
  partnership_types: PartnershipType[]
  country: PartnershipCountry
  city?: string
  website_or_social?: string
  audience_reach: PartnershipAudienceReach
  timeline?: string
  message?: string
}

export const createPartnershipInquiryStep = createStep(
  "create-partnership-inquiry",
  async (input: CreatePartnershipInquiryInput, { container }) => {
    const service: PartnershipModuleService = container.resolve(PARTNERSHIP_MODULE)
    const inquiry = await service.createPartnershipInquiries({
      name: input.name,
      email: input.email,
      organization: input.organization,
      // model.json() is typed as an object, but jsonb stores the array as is.
      partnership_types: input.partnership_types as unknown as Record<string, unknown>,
      country: input.country,
      city: input.city || null,
      website_or_social: input.website_or_social || null,
      audience_reach: input.audience_reach,
      timeline: input.timeline || null,
      message: input.message || null,
      status: "new",
    })
    return new StepResponse(inquiry, inquiry.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }
    const service: PartnershipModuleService = container.resolve(PARTNERSHIP_MODULE)
    await service.deletePartnershipInquiries(id)
  }
)

export const createPartnershipInquiryWorkflow = createWorkflow(
  "create-partnership-inquiry",
  function (input: CreatePartnershipInquiryInput) {
    const inquiry = createPartnershipInquiryStep(input)
    // The staff notice is sent by a subscriber in the worker (with retries),
    // so a mail failure can never undo the stored inquiry.
    emitEventStep({
      eventName: PARTNERSHIP_INQUIRY_SUBMITTED,
      data: transform({ inquiry }, ({ inquiry }) => ({ id: inquiry.id })),
    })
    return new WorkflowResponse(inquiry)
  }
)
