import { createCartWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { COMPANY_MODULE } from "../../modules/company"
import { CartDTO } from "@medusajs/framework/types"

createCartWorkflow.hooks.cartCreated(
  async (
    { cart },
    { container },
  ): Promise<
    | StepResponse<undefined, null>
    | StepResponse<undefined, { cart_id: string; company_id: string }>
  > => {
    const cartInputdata = cart as CartDTO
    const companyId = cartInputdata.metadata?.company_id
    const customerId = cartInputdata.customer_id

    if (!companyId || !customerId) {
      return new StepResponse(undefined, null)
    }

    // A cart is linked only to the company its customer works for.
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["employee.company_id"],
      filters: { id: customerId },
    })

    if (customer?.employee?.company_id !== companyId) {
      return new StepResponse(undefined, null)
    }

    const remoteLink = container.resolve(ContainerRegistrationKeys.LINK)

    await remoteLink.create({
      [COMPANY_MODULE]: {
        company_id: companyId,
      },
      [Modules.CART]: {
        cart_id: cartInputdata.id,
      },
    })

    return new StepResponse(undefined, {
      cart_id: cartInputdata.id,
      company_id: companyId as string,
    })
  },
  async (
    input: { cart_id: string; company_id: string } | null,
    { container },
  ) => {
    if (!input) {
      return
    }

    const remoteLink = container.resolve(ContainerRegistrationKeys.LINK)

    await remoteLink.dismiss({
      [COMPANY_MODULE]: {
        company_id: input.company_id,
      },
      [Modules.CART]: {
        cart_id: input.cart_id,
      },
    })
  },
)
