import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ORDER_CODE_MODULE } from "../../modules/order-code"
import type OrderCodeModuleService from "../../modules/order-code/service"
import { ensureOrderCode } from "./ensure-order-code"

export const ensureOrderCodeStep = createStep(
  "ensure-order-code",
  async (input: { order_id: string }, { container }) => {
    const result = await ensureOrderCode(container, input.order_id)
    return new StepResponse(result, result.created ? result.id : null)
  },
  async (createdId: string | null, { container }) => {
    if (!createdId) return
    const service: OrderCodeModuleService = container.resolve(ORDER_CODE_MODULE)
    await service.deleteOrderCodes(createdId)
  },
)

/** Gives an order its public code unless it already has one. Idempotent. */
export const ensureOrderCodeWorkflow = createWorkflow(
  "ensure-order-code",
  function (input: { order_id: string }) {
    return new WorkflowResponse(ensureOrderCodeStep(input))
  },
)

/** Runs the workflow and returns the order's code. */
export async function assignOrderCode(
  container: Parameters<typeof ensureOrderCodeWorkflow>[0],
  orderId: string,
): Promise<string> {
  const { result } = await ensureOrderCodeWorkflow(container).run({ input: { order_id: orderId } })
  return result.code
}
