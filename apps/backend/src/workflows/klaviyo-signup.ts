import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  createOrUpdateKlaviyoProfile,
  sendKlaviyoEvent,
  subscribeToKlaviyoList,
} from "../utils/klaviyo"

export type KlaviyoSignupInput = {
  email: string
  /** Shown in Klaviyo as the consent source, e.g. "Footer" or "Find your matcha". */
  source: string
  list: "newsletter" | "cafe"
  /** Only subscribe to marketing when the visitor ticked consent. */
  subscribe: boolean
  first_name?: string
  last_name?: string
  properties?: Record<string, unknown>
  event?: { name: string; properties: Record<string, unknown> }
}

const LIST_ENV = {
  newsletter: "KLAVIYO_NEWSLETTER_LIST_ID",
  cafe: "KLAVIYO_CAFE_LIST_ID",
} as const

export const syncKlaviyoSignupStep = createStep(
  "sync-klaviyo-signup",
  async (input: KlaviyoSignupInput, { container }) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

    if (!process.env.KLAVIYO_API_KEY) {
      logger.warn(
        `[Klaviyo] KLAVIYO_API_KEY not set; skipped ${input.list} signup from "${input.source}"`
      )
      return new StepResponse({ synced: false })
    }

    const profile = {
      email: input.email,
      first_name: input.first_name,
      last_name: input.last_name,
      properties: input.properties,
    }

    if (!(await createOrUpdateKlaviyoProfile(profile))) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "We couldn't save your details. Please try again."
      )
    }

    const listId = process.env[LIST_ENV[input.list]]
    if (input.subscribe) {
      if (listId) {
        await subscribeToKlaviyoList({
          email: input.email,
          listId,
          source: input.source,
        })
      } else {
        logger.warn(`[Klaviyo] ${LIST_ENV[input.list]} not set; profile saved without list subscription`)
      }
    }

    if (input.event) {
      await sendKlaviyoEvent({
        metricName: input.event.name,
        profile,
        properties: { ...input.event.properties, Source: input.source },
      })
    }

    return new StepResponse({ synced: true })
  }
)

export const klaviyoSignupWorkflow = createWorkflow(
  "klaviyo-signup",
  (input: KlaviyoSignupInput) => {
    const result = syncKlaviyoSignupStep(input)
    return new WorkflowResponse(result)
  }
)
