import { Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"

/**
 * Finds the "Return by mail" shipping option: the one whose rules include
 * is_return = "true". Shared by GET /store/return-shipping-option and the
 * order link route, so a guest and a logged-in customer see the same option.
 */

export type ShippingOptionRule = {
  attribute: string
  value: string | string[] | null
  operator: string | null
}

export type ShippingOptionWithRules = {
  id: string
  name: string
  rules: ShippingOptionRule[] | null | undefined
}

export type ReturnShippingOption = { id: string; name: string }

function isReturnRule(rule: ShippingOptionRule): boolean {
  return rule.attribute === "is_return" && rule.operator === "eq" && rule.value === "true"
}

/** Pure: the first option marked as a return option, or null. */
export function pickReturnShippingOption(
  options: ShippingOptionWithRules[]
): ReturnShippingOption | null {
  const match = options.find((option) =>
    (option.rules ?? []).some((rule) => isReturnRule(rule))
  )
  return match ? { id: match.id, name: match.name } : null
}

export async function findReturnShippingOption(
  container: MedusaContainer
): Promise<ReturnShippingOption | null> {
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const options = (await fulfillment.listShippingOptions(
    {},
    { relations: ["rules"] }
  )) as unknown as ShippingOptionWithRules[]
  return pickReturnShippingOption(options)
}
