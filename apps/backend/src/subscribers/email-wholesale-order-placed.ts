import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import type { SmtpAttachment } from "../email/smtp"
import {
  issueWholesaleInvoice,
  resolveInvoiceNinjaEntity,
  type InvoiceCompanyInput,
  type WholesaleInvoiceOrderInput,
} from "../utils/invoiceninja"
import { isWholesaleOrder } from "../utils/wholesale"
import { assignOrderCode } from "../workflows/order-code/ensure-order-code-workflow"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"
import {
  buildWholesaleOrderPlaced,
  type WholesaleOrderInput,
} from "../utils/wholesale-events"

/**
 * The wholesale counterpart of the retail order email: one "Wholesale Order
 * Placed" event with no retail review, help or product links. When Invoice
 * Ninja is configured, issues a paid invoice and attaches the PDF to the email.
 */
export default async function emailWholesaleOrderPlacedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string }>) {
  const { data } = event
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  await assignOrderCode(container, data.id)

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "created_at",
      "order_code.code",
      "email",
      "currency_code",
      "subtotal",
      "item_subtotal",
      "shipping_total",
      "tax_total",
      "discount_total",
      "total",
      "metadata",
      "sales_channel.id",
      "sales_channel.metadata",
      "billing_address.*",
      "shipping_address.*",
      "items.*",
      "customer.first_name",
      "customer.employee.company.id",
      "customer.employee.company.name",
      "customer.employee.company.email",
      "customer.employee.company.phone",
      "customer.employee.company.address",
      "customer.employee.company.city",
      "customer.employee.company.state",
      "customer.employee.company.zip",
      "customer.employee.company.country",
      "customer.employee.company.us_ein",
      "customer.employee.company.ca_gst_hst_number",
      "customer.employee.company.tax_exempt",
    ],
    filters: { id: data.id },
  })

  if (!isWholesaleOrder(order)) {
    return
  }
  if (!order?.email) {
    logger.warn(`[Email] Wholesale order ${data.id} missing customer email`)
    return
  }

  const company = order.customer?.employee?.company as InvoiceCompanyInput | undefined
  if (!company) {
    logger.warn(`[Email] Wholesale order ${data.id} missing customer company`)
    return
  }

  let attachments: SmtpAttachment[] | undefined
  try {
    const issued = await issueWholesaleInvoice(
      order as WholesaleInvoiceOrderInput,
      company,
    )
    if (issued) {
      attachments = [issued.pdf]
      const currentMeta = (order.metadata ?? {}) as Record<string, unknown>
      if (currentMeta.invoiceninja_invoice_id !== issued.invoiceId) {
        await updateOrderWorkflow(container).run({
          input: {
            id: order.id,
            user_id: "system",
            metadata: {
              ...currentMeta,
              invoiceninja_entity: issued.entity,
              invoiceninja_invoice_id: issued.invoiceId,
              invoiceninja_invoice_number: issued.invoiceNumber,
              invoiceninja_invitation_key: issued.invitationKey,
            },
          },
        })
      }
    } else {
      const entity = resolveInvoiceNinjaEntity(order as WholesaleInvoiceOrderInput)
      const tokenVar = entity === "ca" ? "INVOICENINJA_CA_TOKEN" : "INVOICENINJA_US_TOKEN"
      logger.warn(
        `[InvoiceNinja] Skipped invoice for wholesale order ${order.id}: INVOICENINJA_API_URL or ${tokenVar} is not configured`,
      )
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.error(`[InvoiceNinja] Failed to issue invoice for wholesale order ${order.id}: ${message}`)
  }

  await dispatchServiceEmail(
    buildWholesaleOrderPlaced(order as WholesaleOrderInput, company.name ?? ""),
    container,
    undefined,
    attachments,
  )
}

const DELIVERY_EVENT = "guirui.email.wholesale-order-placed"

export const config: SubscriberConfig = {
  event: ["order.placed", DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
