import { PromotionActions } from "@medusajs/framework/utils"

/** Campaign identifier shared by every ambassador code (set in the admin). */
export const AMBASSADOR_CAMPAIGN_IDENTIFIER = "ambassador-pilot"

/**
 * Promotion context attribute set while an ambassador code is on the cart.
 * Rules on it use the `ne` operator, which passes when the attribute is absent.
 */
export const AMBASSADOR_CONTEXT_ATTRIBUTE = "ambassador_code"
export const AMBASSADOR_CONTEXT_VALUE = "true"

/** Cart-level rule that keeps an automatic promotion off ambassador carts. */
export const NO_AMBASSADOR_CODE_RULE = {
  attribute: AMBASSADOR_CONTEXT_ATTRIBUTE,
  operator: "ne" as const,
  values: [AMBASSADOR_CONTEXT_VALUE],
}

type Adjustment = { code?: string | null }
type CartWithAdjustments = {
  items?: { adjustments?: Adjustment[] | null }[] | null
  shipping_methods?: { adjustments?: Adjustment[] | null }[] | null
}

/**
 * The manual codes the cart will carry once updateCartPromotionsWorkflow has
 * applied the action. Mirrors Medusa's own getPromotionCodesToApply step: the
 * codes already on the cart are the ones on its adjustments.
 */
export function codesAfterAction({
  cart,
  action,
  promoCodes,
}: {
  cart: CartWithAdjustments
  action?: string
  promoCodes?: string[]
}): string[] {
  const codes = new Set<string>()
  for (const object of [...(cart.items ?? []), ...(cart.shipping_methods ?? [])]) {
    for (const adjustment of object.adjustments ?? []) {
      if (adjustment.code) {
        codes.add(adjustment.code)
      }
    }
  }
  const incoming = promoCodes ?? []
  if (action === PromotionActions.REMOVE) {
    incoming.forEach((code) => codes.delete(code))
  }
  if (action === PromotionActions.REPLACE) {
    codes.clear()
  }
  if (action === PromotionActions.REPLACE || action === PromotionActions.ADD || !action) {
    incoming.forEach((code) => codes.add(code))
  }
  return [...codes]
}

type RuleLike = { attribute?: string | null }

/** True when the promotion's cart-level rules lack the ambassador exclusion. */
export function lacksNoAmbassadorRule(rules: RuleLike[] | null | undefined): boolean {
  return !(rules ?? []).some((rule) => rule.attribute === AMBASSADOR_CONTEXT_ATTRIBUTE)
}

export const AMBASSADOR_CAMPAIGN_NAME = "Ambassador pilot"

/**
 * Budget of the ambassador campaign: each customer email can use one ambassador
 * code in total, across all ambassador codes. Medusa calls this budget type
 * "use_by_attribute" (usage limited per value of an attribute).
 */
export const AMBASSADOR_CAMPAIGN_BUDGET = {
  type: "use_by_attribute" as const,
  attribute: "customer_email",
  limit: 1,
}
