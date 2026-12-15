import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/** An invited company is approved unreviewed, so these must be filled in. */
const REQUIRED_FIELDS = [
  "name",
  "phone",
  "address",
  "city",
  "state",
  "zip",
] as const

type RequiredCompanyFields = Partial<
  Record<(typeof REQUIRED_FIELDS)[number], string | null>
>

export const assertInvitedApplicationStep = createStep(
  "assert-invited-application",
  async (input: { invited: boolean; company: RequiredCompanyFields }) => {
    const missing = input.invited
      ? REQUIRED_FIELDS.filter((field) => !input.company[field]?.trim())
      : []
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `An invited application needs these business fields: ${missing.join(", ")}`,
      )
    }
    return new StepResponse(void 0)
  },
)
