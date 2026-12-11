import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { requestOrderTransferWorkflow } from "@medusajs/medusa/core-flows"
import { ORDER_CODE_MODULE } from "../../modules/order-code"
import type OrderCodeModuleService from "../../modules/order-code/service"
import { isWholesaleOrder } from "../../utils/wholesale"
import { planOrderTransfer, type TransferRejection } from "./plan"

export type RequestOrderTransferByNumberInput = {
  /** Canonical public order code, e.g. GR-7K3M9Q (already parsed by the route validator). */
  order_code: string
  customer_id: string
}

export const TRANSFER_NOT_FOUND_MESSAGE =
  "We couldn't find an order with that number under your account email."
export const TRANSFER_ALREADY_YOURS_MESSAGE = "This order is already in your account."

const REJECTIONS: Record<TransferRejection, () => MedusaError> = {
  "not-found": () => new MedusaError(MedusaError.Types.NOT_FOUND, TRANSFER_NOT_FOUND_MESSAGE),
  "already-yours": () =>
    new MedusaError(MedusaError.Types.CONFLICT, TRANSFER_ALREADY_YOURS_MESSAGE),
}

const resolveTransferOrderStep = createStep(
  "resolve-transfer-order",
  async (input: RequestOrderTransferByNumberInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    // Orders are found by their public code only: the sequential order number
    // is never accepted, so it cannot be used to walk through other orders.
    const codes: OrderCodeModuleService = container.resolve(ORDER_CODE_MODULE)
    const [codeRow] = await codes.listOrderCodes({ code: input.order_code })
    const orders = codeRow
      ? (
          await query.graph({
            entity: "order",
            fields: ["id", "email", "status", "customer_id", "sales_channel.metadata"],
            filters: { id: codeRow.order_id },
          })
        ).data
      : []
    const order = orders[0] as
      | {
          id: string
          email?: string | null
          status?: string | null
          customer_id?: string | null
          sales_channel?: { metadata?: Record<string, unknown> | null } | null
        }
      | undefined

    const { data: customers } = await query.graph({
      entity: "customer",
      fields: ["id", "email"],
      filters: { id: input.customer_id },
    })
    const accountEmail = (customers[0] as { email?: string | null } | undefined)?.email ?? null

    let owner: { id: string; hasAccount: boolean } | null = null
    if (order?.customer_id) {
      const { data } = await query.graph({
        entity: "customer",
        fields: ["id", "has_account"],
        filters: { id: order.customer_id },
      })
      const row = data[0] as { id: string; has_account?: boolean } | undefined
      owner = row ? { id: row.id, hasAccount: Boolean(row.has_account) } : null
    }

    const plan = planOrderTransfer({
      callerId: input.customer_id,
      accountEmail,
      order: order
        ? {
            email: order.email,
            status: order.status,
            customerId: order.customer_id,
            isWholesale: isWholesaleOrder(order),
          }
        : null,
      owner,
    })

    if (plan.action === "reject") throw REJECTIONS[plan.reason]()
    if (!order) throw REJECTIONS["not-found"]()
    return new StepResponse({ order_id: order.id, email: (accountEmail as string).trim() })
  },
)

/**
 * Starts Medusa's own order transfer (which emails the confirmation link to
 * the order's email) for an order the shopper names by public order code. The order
 * email must match the signed-in customer's account email.
 */
export const requestOrderTransferByNumberWorkflow = createWorkflow(
  "request-order-transfer-by-number",
  function (input: RequestOrderTransferByNumberInput) {
    const target = resolveTransferOrderStep(input)

    const transferInput = transform({ input, target }, ({ input, target }) => ({
      order_id: target.order_id,
      customer_id: input.customer_id,
      logged_in_user: input.customer_id,
    }))
    requestOrderTransferWorkflow.runAsStep({ input: transferInput })

    return new WorkflowResponse(
      transform({ input, target }, ({ input, target }) => ({
        order_code: input.order_code,
        email: target.email,
      })),
    )
  },
)
