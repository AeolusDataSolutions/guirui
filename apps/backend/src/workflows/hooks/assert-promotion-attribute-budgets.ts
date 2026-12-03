import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

const BY_ATTRIBUTE = "use_by_attribute"

type Budget = {
  id: string
  type?: string | null
  attribute?: string | null
  limit?: number | string | null
}

type CartPromotion = {
  code?: string | null
  campaign?: { budget?: Budget | null } | null
}

/**
 * The attribute value a budget counts uses against, taken from the cart as it
 * is now. Medusa stores usage under the exact value the cart had when the
 * order completed, so an email is also tried lowercased.
 */
function attributeValues(
  attribute: string,
  cart: { email?: string | null; customer_id?: string | null },
): string[] {
  if (attribute === "customer_email" && cart.email) {
    return [...new Set([cart.email, cart.email.toLowerCase()])]
  }
  if (attribute === "customer_id" && cart.customer_id) {
    return [cart.customer_id]
  }
  return []
}

/**
 * Medusa checks a use_by_attribute budget (e.g. one ambassador code per email)
 * only when a code is applied. Changing the cart email afterwards does not
 * recompute promotions, so completion re-checks it here. Read-only: usage is
 * registered by the completion workflow itself, after this validation.
 */
export async function assertPromotionAttributeBudgets(
  container: MedusaContainer,
  cartId: string,
): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: [
      "email",
      "customer_id",
      "promotions.code",
      "promotions.campaign.budget.id",
      "promotions.campaign.budget.type",
      "promotions.campaign.budget.attribute",
      "promotions.campaign.budget.limit",
    ],
    filters: { id: cartId },
  })

  const promotions = ((cart?.promotions ?? []) as (CartPromotion | null)[])
    .flatMap((promotion) => (promotion ? [promotion] : []))

  for (const promotion of promotions) {
    const budget = promotion.campaign?.budget
    if (
      !budget ||
      budget.type !== BY_ATTRIBUTE ||
      !budget.attribute ||
      budget.limit == null
    ) {
      continue
    }

    const values = attributeValues(budget.attribute, cart)
    if (!values.length) {
      continue
    }

    const { data: usages } = await query.graph({
      entity: "campaign_budget_usage",
      fields: ["attribute_value", "used"],
      filters: { budget_id: budget.id, attribute_value: values },
    })

    const used = Math.max(0, ...usages.map((usage) => Number(usage.used)))
    if (used >= Number(budget.limit)) {
      const who =
        budget.attribute === "customer_email"
          ? "this email address"
          : "this account"
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `The code ${promotion.code} has already been used with ${who}. Remove it to place your order`,
      )
    }
  }
}
