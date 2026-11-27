import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { WHOLESALE_GROUP_HANDLE } from "../../../utils/wholesale"

/**
 * Finds the shared "Wholesale – approved" customer group by its handle. The
 * group comes from the wholesale setup release script, so a missing group is a
 * deployment problem and the workflow stops instead of guessing.
 */
export const resolveWholesaleGroupStep = createStep(
  "resolve-wholesale-group",
  async (_input: void, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: groups } = await query.graph({
      entity: "customer_group",
      fields: ["id", "metadata"],
    })
    const group = groups.find(
      (candidate) => candidate.metadata?.handle === WHOLESALE_GROUP_HANDLE,
    )
    if (!group) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        'The "Wholesale – approved" customer group does not exist. Run the wholesale setup script first.',
      )
    }
    return new StepResponse(group.id)
  },
)
