import { randomUUID } from "node:crypto"
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../../../../email/dispatch"
import {
  buildBulkQuoteInternalNotice,
  DEFAULT_WHOLESALE_NOTIFY_EMAIL,
} from "../../../../utils/wholesale-events"
import { wholesaleChannelIds } from "../wholesale-channels"
import type { StoreWholesaleQuoteRequestType } from "./validators"

/**
 * Accepts a bulk quote request from an approved wholesale buyer right on the
 * product page and emails the wholesale inbox with reply-to set to the buyer.
 */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreWholesaleQuoteRequestType>,
  res: MedusaResponse,
) => {
  const isWholesale = (
    await wholesaleChannelIds(req as unknown as MedusaStoreRequest)
  ).length > 0
  if (!isWholesale) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Quote requests are only available on the wholesale channel.",
    )
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: [
      "id",
      "email",
      "first_name",
      "last_name",
      "phone",
      "employee.company.id",
      "employee.company.name",
      "employee.company.status",
      "employee.company.country",
    ],
    filters: { id: req.auth_context.actor_id },
  })

  const company = customer?.employee?.company
  if (!customer?.email || !company || company.status !== "approved") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "An approved wholesale account is required to request a bulk quote.",
    )
  }

  const body = req.validatedBody
  const notifyEmail =
    process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL

  const payload = buildBulkQuoteInternalNotice(
    {
      id: company.id,
      name: company.name,
      country: company.country,
    },
    {
      email: customer.email,
      first_name: customer.first_name,
      last_name: customer.last_name,
      phone: customer.phone,
    },
    {
      requestId: randomUUID(),
      productTitle: body.product_title,
      variantSku: body.variant_sku,
      quantity: body.quantity,
      orderType: body.order_type,
      cadence: body.order_type === "recurring" ? body.cadence : undefined,
      timeline: body.timeline,
      currencyCode: body.currency_code,
      notes: body.notes,
    },
    notifyEmail,
  )

  await dispatchServiceEmail(payload, req.scope, customer.email)

  res.json({ ok: true })
}
