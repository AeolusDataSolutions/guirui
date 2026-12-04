import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  AMBASSADOR_CAMPAIGN_IDENTIFIER,
  AMBASSADOR_CONTEXT_ATTRIBUTE,
  AMBASSADOR_CONTEXT_VALUE,
  codesAfterAction,
} from "../../utils/ambassador"

/**
 * Tells the promotion engine whether an ambassador code will be on the cart,
 * so automatic promotions (TRIO) can exclude themselves with an
 * `ambassador_code ne true` rule. Runs on every promotion recompute, including
 * the refresh after add to cart. Adds nothing when no code is involved, which
 * is also what makes the `ne` rule pass.
 */
updateCartPromotionsWorkflow.hooks.setPromotionContext(
  async ({ cart, action, promo_codes }, { container }) => {
    const codes = codesAfterAction({
      cart,
      action: action as string | undefined,
      promoCodes: promo_codes as string[] | undefined,
    })
    if (!codes.length) {
      return new StepResponse({})
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: ["id", "code", "campaign.campaign_identifier"],
      filters: { code: codes },
    })
    const hasAmbassadorCode = promotions.some(
      (promotion) => promotion.campaign?.campaign_identifier === AMBASSADOR_CAMPAIGN_IDENTIFIER,
    )
    return new StepResponse(
      hasAmbassadorCode ? { [AMBASSADOR_CONTEXT_ATTRIBUTE]: AMBASSADOR_CONTEXT_VALUE } : {},
    )
  },
)
