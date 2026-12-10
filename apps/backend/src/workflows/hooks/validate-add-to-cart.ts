import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { assertCartChannelProducts } from "./assert-cart-channel-products"
import { assertSampleLimits } from "./assert-sample-limits"
import { assertWholesaleCartAccess } from "./assert-wholesale-access"
import { getCartApprovalStatus } from "../../utils/get-cart-approval-status"

addToCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  await assertWholesaleCartAccess(container, cart.id)
  await assertCartChannelProducts(
    container,
    cart.id,
    input.items.map(({ variant_id }) => variant_id),
  )

  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [queryCart],
  } = await query.graph({
    entity: "cart",
    fields: [
      "approvals.*",
      "customer_id",
      "items.variant_id",
      "items.quantity",
    ],
    filters: {
      id: cart.id,
    },
  })

  const { isPendingApproval } = getCartApprovalStatus(queryCart)

  if (isPendingApproval) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Cart is pending approval",
    )
  }

  await assertSampleLimits(container, queryCart.customer_id, [
    ...(queryCart.items ?? []).flatMap((item) =>
      item
        ? [{ variant_id: item.variant_id, quantity: Number(item.quantity) }]
        : [],
    ),
    ...input.items.map(({ variant_id, quantity }) => ({
      variant_id,
      quantity: Number(quantity),
    })),
  ])

  return new StepResponse(undefined, null)
})
