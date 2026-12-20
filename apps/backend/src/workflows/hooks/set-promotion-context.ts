import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  AMBASSADOR_CAMPAIGN_IDENTIFIER,
  AMBASSADOR_CONTEXT_ATTRIBUTE,
  AMBASSADOR_CONTEXT_VALUE,
  codesAfterAction,
} from "../../utils/ambassador"
import { CAFE_OFFER_COMPANY_ATTRIBUTE } from "../../utils/cafe-offer"
import { SAMPLE_BOX_SKU } from "../../scripts/wholesale-sample-box"

type ContextCart = {
  customer_id?: string | null
  customer?: { id?: string | null } | null
  items?: { variant_sku?: string | null }[] | null
}

/**
 * The company of the cart's buyer, when the cart holds a sample box. A café's
 * own sample box code is an automatic promotion with a rule on this attribute,
 * so it applies to that company's cart and no one else's. Only looked up for
 * sample box carts, so other carts cost no query.
 */
async function cafeOfferContext(
  cart: ContextCart,
  query: { graph: (...args: any[]) => Promise<{ data: any[] }> },
): Promise<Record<string, string>> {
  const customerId = cart.customer?.id ?? cart.customer_id
  const hasSampleBox = (cart.items ?? []).some((item) => item?.variant_sku === SAMPLE_BOX_SKU)
  if (!customerId || !hasSampleBox) return {}

  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.company_id"],
    filters: { id: customerId },
  })
  const companyId = customer?.employee?.company_id
  return companyId ? { [CAFE_OFFER_COMPANY_ATTRIBUTE]: companyId } : {}
}

/**
 * Tells the promotion engine whether an ambassador code will be on the cart,
 * so automatic promotions (TRIO) can exclude themselves with an
 * `ambassador_code ne true` rule. Runs on every promotion recompute, including
 * the refresh after add to cart. Adds nothing when no code is involved, which
 * is also what makes the `ne` rule pass.
 */
updateCartPromotionsWorkflow.hooks.setPromotionContext(
  async ({ cart, action, promo_codes }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const cafeOffer = await cafeOfferContext(cart as ContextCart, query)

    const codes = codesAfterAction({
      cart,
      action: action as string | undefined,
      promoCodes: promo_codes as string[] | undefined,
    })
    if (!codes.length) {
      return new StepResponse(cafeOffer)
    }

    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: ["id", "code", "campaign.campaign_identifier"],
      filters: { code: codes },
    })
    const hasAmbassadorCode = promotions.some(
      (promotion) => promotion.campaign?.campaign_identifier === AMBASSADOR_CAMPAIGN_IDENTIFIER,
    )
    return new StepResponse({
      ...cafeOffer,
      ...(hasAmbassadorCode ? { [AMBASSADOR_CONTEXT_ATTRIBUTE]: AMBASSADOR_CONTEXT_VALUE } : {}),
    })
  },
)
