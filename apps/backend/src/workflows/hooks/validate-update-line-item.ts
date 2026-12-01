import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateLineItemInCartWorkflow } from "@medusajs/medusa/core-flows"
import { assertSampleLimits } from "./assert-sample-limits"

updateLineItemInCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [current],
  } = await query.graph({
    entity: "cart",
    fields: ["customer_id", "items.id", "items.variant_id", "items.quantity"],
    filters: { id: cart.id },
  })

  await assertSampleLimits(
    container,
    current?.customer_id,
    (current?.items ?? []).flatMap((item) =>
      item
        ? [
            {
              variant_id: item.variant_id,
              quantity: Number(
                item.id === input.item_id
                  ? (input.update.quantity ?? item.quantity)
                  : item.quantity,
              ),
            },
          ]
        : [],
    ),
  )

  return new StepResponse(undefined, null)
})
