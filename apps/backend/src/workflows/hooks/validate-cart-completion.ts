import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { usShippingAddressProblem } from "../../modules/us-sales-tax/cart-validation"
import { isUsSalesTaxEnabled } from "../../modules/us-sales-tax/constants"
import { assertCartChannelProducts } from "./assert-cart-channel-products"
import { assertRunCartMayComplete } from "./assert-run-cart"
import { assertPromotionAttributeBudgets } from "./assert-promotion-attribute-budgets"
import { assertSampleLimits } from "./assert-sample-limits"
import { assertWholesaleCartAccess } from "./assert-wholesale-access"
import { getCartApprovalStatus } from "../../utils/get-cart-approval-status"
import { checkSpendingLimit } from "../../utils/check-spending-limit"
import { HttpTypes } from "@medusajs/framework/types"

// Medusa allows one handler per workflow hook, so every completion check lives
// in this single handler: the US sales tax address check, then the B2B checks.
completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  await assertWholesaleCartAccess(container, cart.id)
  await assertRunCartMayComplete(container, cart)

  // Stops a US cart without a valid ZIP from completing untaxed. Only reads the
  // cart (mutating here would not be rolled back). A cart that already
  // completed returns its existing order, so it is skipped. A no-op unless
  // Stripe Tax is enabled.
  if (isUsSalesTaxEnabled(process.env) && !cart?.completed_at) {
    const problem = usShippingAddressProblem(cart?.shipping_address)
    if (problem) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, problem)
    }
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [queryCart],
  } = await query.graph({
    entity: "cart",
    fields: [
      "approvals.*",
      "customer_id",
      "total",
      "items.variant_id",
      "items.quantity",
    ],
    filters: {
      id: cart.id,
    },
  })

  // Check if cart is pending approval
  const { isPendingApproval } = getCartApprovalStatus(queryCart)

  if (isPendingApproval) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Cart is pending approval",
    )
  }

  // A cart that already completed returns its existing order, whose samples
  // would count against it.
  if (!cart?.completed_at) {
    await assertCartChannelProducts(
      container,
      cart.id,
      (queryCart.items ?? []).map((item) => item?.variant_id),
    )
    await assertSampleLimits(
      container,
      queryCart.customer_id,
      (queryCart.items ?? []).flatMap((item) =>
        item
          ? [{ variant_id: item.variant_id, quantity: Number(item.quantity) }]
          : [],
      ),
    )
  }

  // Medusa checks per-email/customer promotion budgets only when a code is
  // applied, so a cart whose email changed afterwards is re-checked here.
  if (!cart?.completed_at) {
    await assertPromotionAttributeBudgets(container, cart.id)
  }

  // Check if spending limit will be exceeded
  if (queryCart.customer_id) {
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["employee.spending_limit"],
      filters: {
        id: queryCart.customer_id,
      },
    })

    if (customer.employee?.spending_limit) {
      const spendLimitExceeded = checkSpendingLimit(
        queryCart as any,
        customer as any,
      )

      if (spendLimitExceeded) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "Cart total exceeds spending limit",
        )
      }
    }
  }

  return new StepResponse(undefined, null)
})
