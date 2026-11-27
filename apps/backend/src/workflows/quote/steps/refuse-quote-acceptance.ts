import { MedusaError } from "@medusajs/framework/utils"
import { createStep } from "@medusajs/framework/workflows-sdk"
import { QUOTE_ACCEPTANCE_ENABLED } from "../../../utils/wholesale"

export const QUOTE_ACCEPTANCE_UNAVAILABLE_MESSAGE =
  "Accepting quotes online is not available yet. Contact cafes@guiruimatcha.com."

/** Refuses online quote acceptance while QUOTE_ACCEPTANCE_ENABLED is false. */
export const refuseQuoteAcceptanceStep = createStep(
  "refuse-quote-acceptance",
  async function () {
    if (!QUOTE_ACCEPTANCE_ENABLED) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        QUOTE_ACCEPTANCE_UNAVAILABLE_MESSAGE,
      )
    }
  },
)
