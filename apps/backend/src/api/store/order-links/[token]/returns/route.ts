import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createAndCompleteReturnOrderWorkflow } from "@medusajs/medusa/core-flows"
import {
  GUEST_ORDER_FIELDS,
  returnItemsError,
} from "../../../../../utils/guest-order-view"
import {
  OrderLinkError,
  orderLinkMatchesEmail,
  verifyOrderLink,
  type VerifiedOrderLink,
} from "../../../../../utils/order-links"
import { findReturnShippingOption } from "../../../../../utils/return-shipping-option"
import type { StoreOrderLinkReturnType } from "./validators"

const UNOPENED_REASON_VALUE = "unopened"
const INVALID_LINK_MESSAGE = "This help link is invalid or has expired."
const EXPIRED_LINK_MESSAGE = "This help link has expired. Open the latest email from us for a new one."
const WRONG_LINK_MESSAGE = "This link cannot be used to request a return."

type StoreOrderLinkReturnRequest = MedusaRequest<StoreOrderLinkReturnType>

type LinkCheck =
  | { ok: true; link: VerifiedOrderLink }
  | { ok: false; status: 400 | 410; message: string }

function checkHelpToken(token: string): LinkCheck {
  try {
    return { ok: true, link: verifyOrderLink(token) }
  } catch (error) {
    if (error instanceof OrderLinkError && error.reason === "missing_secret") {
      throw error
    }
    if (error instanceof OrderLinkError && error.reason === "expired") {
      return { ok: false, status: 410, message: EXPIRED_LINK_MESSAGE }
    }
    return { ok: false, status: 400, message: INVALID_LINK_MESSAGE }
  }
}

/** The id of the "unopened" return reason that the returns setup script creates. */
async function findUnopenedReasonId(container: MedusaContainer): Promise<string> {
  const orderModule = container.resolve(Modules.ORDER)
  const [reason] = await orderModule.listReturnReasons({ value: UNOPENED_REASON_VALUE })
  if (!reason) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "The unopened return reason is not configured"
    )
  }
  return reason.id
}

/**
 * Guest return request from a help link. The order id comes from the verified
 * token, never from the body. Runs the same core workflow as POST /store/returns
 * with a fixed reason, the return-by-mail option and receive_now off.
 */
export const POST = async (req: StoreOrderLinkReturnRequest, res: MedusaResponse) => {
  const checked = checkHelpToken(req.params.token)
  if (!checked.ok) {
    res.status(checked.status).json({
      type: checked.status === 410 ? "expired" : "invalid_data",
      message: checked.message,
    })
    return
  }
  if (checked.link.kind !== "help") {
    res.status(400).json({ type: "invalid_data", message: WRONG_LINK_MESSAGE })
    return
  }
  const link = checked.link

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: GUEST_ORDER_FIELDS,
    filters: { id: link.orderId },
  })

  const email = order?.email
  if (!order || !email || !orderLinkMatchesEmail(link, email)) {
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return
  }

  const body = req.validatedBody
  const itemProblem = returnItemsError(order, body.items)
  if (itemProblem) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, itemProblem)
  }

  const shippingOption = await findReturnShippingOption(req.scope)
  if (!shippingOption) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Return by mail is not set up for this store"
    )
  }

  const reasonId = await findUnopenedReasonId(req.scope)

  const { result } = await createAndCompleteReturnOrderWorkflow(req.scope).run({
    input: {
      order_id: order.id,
      items: body.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        reason_id: reasonId,
      })),
      return_shipping: { option_id: shippingOption.id },
      note: body.note,
      receive_now: false,
    },
  })

  res.status(201).json({ return: { id: result.id, status: "requested" } })
}
