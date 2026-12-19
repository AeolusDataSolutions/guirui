import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ORDER_FACT_FIELDS, toOrderFacts, type OrderFacts } from "../../../modules/chit-chats/order-facts"

export type LoadChitChatsOrderInput = { order_id: string }

export const loadChitChatsOrderStep = createStep(
  "load-chit-chats-order",
  async (input: LoadChitChatsOrderInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: ORDER_FACT_FIELDS,
      filters: { id: input.order_id },
    })
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order ${input.order_id} was not found.`)
    }
    return new StepResponse<OrderFacts>(toOrderFacts(order))
  },
)
