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

type UsageCheck = {
  /** Filter on promotion_campaign_budget_usage.attribute_value. */
  filter: string[] | { $ilike: string }
  /** Whether a stored usage value belongs to the cart's attribute value. */
  matches: (storedValue: string) => boolean
}

/** Escape LIKE wildcards so an email is matched literally by ILIKE. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&")

/**
 * How to find uses of a budget attribute for this cart. Medusa stores usage
 * under the exact value the cart had when the order completed, and compares it
 * case-sensitively when a code is applied. Emails are matched
 * case-insensitively here, so Friend@Example.com and friend@example.com count
 * as one person whichever way the earlier order was stored.
 */
function usageCheck(
  attribute: string,
  cart: { email?: string | null; customer_id?: string | null },
): UsageCheck | null {
  if (attribute === "customer_email" && cart.email) {
    const email = cart.email.toLowerCase()
    return {
      filter: { $ilike: escapeLike(cart.email) },
      matches: (value) => value.toLowerCase() === email,
    }
  }
  if (attribute === "customer_id" && cart.customer_id) {
    const id = cart.customer_id
    return { filter: [id], matches: (value) => value === id }
  }
  return null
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

    const check = usageCheck(budget.attribute, cart)
    if (!check) {
      continue
    }

    const { data: usages } = await query.graph({
      entity: "campaign_budget_usage",
      fields: ["attribute_value", "used"],
      filters: { budget_id: budget.id, attribute_value: check.filter },
    })

    const used = Math.max(
      0,
      ...usages
        .filter((usage) => check.matches(String(usage.attribute_value)))
        .map((usage) => Number(usage.used)),
    )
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
