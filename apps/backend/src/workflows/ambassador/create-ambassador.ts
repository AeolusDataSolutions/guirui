import { MedusaError, ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createPromotionsWorkflow, emitEventStep } from "@medusajs/medusa/core-flows"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import type AmbassadorModuleService from "../../modules/ambassador/service"
import type { AmbassadorCountry } from "../../modules/ambassador/utils/constants"
import { AMBASSADOR_CAMPAIGN_IDENTIFIER } from "../../utils/ambassador"
import { AmbassadorEvents } from "../../utils/ambassador-events"
import { AMBASSADOR_DISCOUNT_PERCENT, promotionMetadata } from "../../utils/ambassador-promotion"

export type CreateAmbassadorInput = {
  name: string
  email: string
  country: AmbassadorCountry
  code: string
  payout_email?: string
  notes?: string
}

/**
 * Refuses a code that is taken (by an ambassador or by any other promotion) and
 * a store with no ambassador campaign. Both are 400s the admin can act on.
 */
export const prepareAmbassadorStep = createStep(
  "prepare-ambassador",
  async (input: { code: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)

    const { data: campaigns } = await query.graph({
      entity: "campaign",
      fields: ["id"],
      filters: { campaign_identifier: AMBASSADOR_CAMPAIGN_IDENTIFIER },
    })
    if (!campaigns[0]) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `The "${AMBASSADOR_CAMPAIGN_IDENTIFIER}" campaign does not exist. Run the database migrations ` +
          "(the ambassador campaign release script creates it), then try again."
      )
    }

    const [existing] = await service.listAmbassadors({ code: input.code }, { take: 1 })
    if (existing) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `The code ${input.code} already belongs to ambassador ${existing.name}.`
      )
    }
    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: ["id"],
      filters: { code: input.code },
    })
    if (promotions[0]) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `A promotion with the code ${input.code} already exists. Pick another code.`
      )
    }

    return new StepResponse({ campaign_id: campaigns[0].id })
  }
)

export const createAmbassadorRecordStep = createStep(
  "create-ambassador-record",
  async (
    input: CreateAmbassadorInput & { promotion_id: string },
    { container }
  ) => {
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    const ambassador = await service.createAmbassadors({
      name: input.name,
      email: input.email,
      country: input.country,
      code: input.code,
      promotion_id: input.promotion_id,
      payout_email: input.payout_email ?? null,
      status: "active",
      notes: input.notes ?? null,
    })
    return new StepResponse(ambassador, ambassador.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }
    const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
    await service.deleteAmbassadors(id)
  }
)

export const createAmbassadorWorkflow = createWorkflow(
  "create-ambassador",
  function (input: CreateAmbassadorInput) {
    const prepared = prepareAmbassadorStep({ code: input.code })

    const promotionsData = transform({ input, prepared }, ({ input, prepared }) => [
      {
        code: input.code,
        type: "standard" as const,
        status: "active" as const,
        is_automatic: false,
        campaign_id: prepared.campaign_id,
        // This Medusa version's promotions have no description field (only
        // metadata), so the ambassador is recorded there.
        metadata: promotionMetadata(input),
        application_method: {
          type: "percentage" as const,
          target_type: "order" as const,
          allocation: "across" as const,
          value: AMBASSADOR_DISCOUNT_PERCENT,
        },
      },
    ])
    const promotions = createPromotionsWorkflow.runAsStep({
      input: { promotionsData },
    })

    const recordInput = transform({ input, promotions }, ({ input, promotions }) => ({
      ...input,
      promotion_id: promotions[0].id,
    }))
    const ambassador = createAmbassadorRecordStep(recordInput)

    emitEventStep({
      eventName: AmbassadorEvents.Created,
      data: transform({ ambassador }, ({ ambassador }) => ({ id: ambassador.id })),
    })

    return new WorkflowResponse(ambassador)
  }
)
