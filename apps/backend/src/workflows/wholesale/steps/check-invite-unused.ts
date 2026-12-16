import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/** `_` and `%` are common in addresses and must not act as wildcards. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&")

/**
 * False when a customer with this address, in any casing, already belongs to a
 * company. Sign-up treats each casing as its own account while an invitation
 * matches all of them, so without this a used link would approve another one.
 */
export const checkInviteUnusedStep = createStep(
  "check-invite-unused",
  async (input: { email: string | null }, { container }) => {
    if (!input.email) return new StepResponse(false)

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: customers } = await query.graph({
      entity: "customer",
      fields: ["id", "employee.company_id"],
      filters: { email: { $ilike: escapeLike(input.email.trim()) } },
    })

    return new StepResponse(
      !customers.some((customer) => Boolean(customer.employee?.company_id)),
    )
  },
)
