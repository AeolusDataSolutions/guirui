import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createOrderWorkflow } from "@medusajs/medusa/core-flows"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { COMPANY_MODULE } from "../../modules/company"
import { ORDER_CODE_MODULE } from "../../modules/order-code"
import type OrderCodeModuleService from "../../modules/order-code/service"
import { ensureOrderCode } from "../order-code/ensure-order-code"

type Compensation = { orderId: string; companyLinked: boolean; orderCodeId: string | null }

// Orders created through createOrderWorkflow (admin, API, imports) get their
// public order code here, in the same workflow run. Checkout orders come from
// completeCartWorkflow, which has no such hook; those get theirs from the order
// read paths and the order.placed subscriber.
createOrderWorkflow.hooks.orderCreated(
  async ({ order }, { container }) => {
    const remoteLink = container.resolve(ContainerRegistrationKeys.LINK)

    const code = await ensureOrderCode(container, order.id)
    const orderCodeId = code.created ? code.id : null

    const companyId = order.metadata?.company_id
    if (companyId) {
      await remoteLink.create({
        [Modules.ORDER]: {
          order_id: order.id,
        },
        [COMPANY_MODULE]: {
          company_id: companyId,
        },
      })
    }

    return new StepResponse<undefined, Compensation>(undefined, {
      orderId: order.id,
      companyLinked: Boolean(companyId),
      orderCodeId,
    })
  },
  async (compensation: Compensation | null | undefined, { container }) => {
    if (!compensation) {
      return
    }

    if (compensation.companyLinked) {
      const remoteLink = container.resolve(ContainerRegistrationKeys.LINK)
      await remoteLink.dismiss({
        [Modules.ORDER]: {
          order_id: compensation.orderId,
        },
      })
    }

    if (compensation.orderCodeId) {
      const service: OrderCodeModuleService = container.resolve(ORDER_CODE_MODULE)
      await service.deleteOrderCodes(compensation.orderCodeId)
    }
  },
)
