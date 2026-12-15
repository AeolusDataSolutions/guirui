import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import emailWholesaleOrderPlacedHandler from "../email-wholesale-order-placed"
import { dispatchServiceEmail, isEmailDelivery } from "../../email/dispatch"
import { issueWholesaleInvoice } from "../../utils/invoiceninja"
import { assignOrderCode } from "../../workflows/order-code/ensure-order-code-workflow"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"

jest.mock("../../email/dispatch", () => ({
  dispatchServiceEmail: jest.fn(),
  isEmailDelivery: jest.fn(),
}))
jest.mock("../../utils/invoiceninja", () => {
  const actual = jest.requireActual("../../utils/invoiceninja")
  return {
    ...actual,
    issueWholesaleInvoice: jest.fn(),
  }
})
jest.mock("../../workflows/order-code/ensure-order-code-workflow", () => ({
  assignOrderCode: jest.fn(),
}))
jest.mock("@medusajs/medusa/core-flows", () => ({
  updateOrderWorkflow: jest.fn(),
}))

const sampleOrder = {
  id: "order_ws_1",
  display_id: 101,
  order_code: { code: "GR-2026-0101" },
  email: "buyer@cafe.test",
  currency_code: "usd",
  total: 193.65,
  metadata: { notes: "Ring bell" },
  sales_channel: { id: "sc_ws", metadata: { handle: "wholesale" } },
  shipping_address: { country_code: "us" },
  items: [{ product_title: "03 Grove", quantity: 2 }],
  customer: {
    employee: {
      company: {
        id: "comp_1",
        name: "Grove Cafe",
      },
    },
  },
}

function makeContainer(order = sampleOrder) {
  const logger = { warn: jest.fn(), error: jest.fn(), info: jest.fn() }
  const query = { graph: jest.fn().mockResolvedValue({ data: [order] }) }
  const container = {
    resolve: jest.fn((key: string) => {
      if (key === ContainerRegistrationKeys.LOGGER) return logger
      if (key === ContainerRegistrationKeys.QUERY) return query
      throw new Error(`Unexpected resolve: ${key}`)
    }),
  }
  return { container, logger }
}

describe("emailWholesaleOrderPlacedHandler", () => {
  const runMetadata = jest.fn()

  beforeEach(() => {
    jest.resetAllMocks()
    jest.mocked(isEmailDelivery).mockResolvedValue(true)
    jest.mocked(assignOrderCode).mockResolvedValue(undefined as never)
    jest.mocked(dispatchServiceEmail).mockResolvedValue(true)
    runMetadata.mockResolvedValue({ result: [] })
    jest.mocked(updateOrderWorkflow).mockReturnValue({ run: runMetadata } as never)
  })

  it("issues an invoice, persists metadata, and attaches the PDF to the confirmation email", async () => {
    const pdf = {
      filename: "invoice-GR-2026-0101.pdf",
      contentType: "application/pdf" as const,
      content: Buffer.from("%PDF-1.4").toString("base64"),
    }
    jest.mocked(issueWholesaleInvoice).mockResolvedValue({
      entity: "us",
      invoiceId: "inv_1",
      invoiceNumber: "GR-2026-0101",
      invitationKey: "key_1",
      pdf,
    })

    const { container } = makeContainer()
    await emailWholesaleOrderPlacedHandler({
      event: { name: "guirui.email.wholesale-order-placed", data: { id: "order_ws_1" } } as never,
      container: container as never,
      pluginOptions: {},
    })

    expect(runMetadata).toHaveBeenCalledWith({
      input: {
        id: "order_ws_1",
        user_id: "system",
        metadata: {
          notes: "Ring bell",
          invoiceninja_entity: "us",
          invoiceninja_invoice_id: "inv_1",
          invoiceninja_invoice_number: "GR-2026-0101",
          invoiceninja_invitation_key: "key_1",
        },
      },
    })
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: "Wholesale Order Placed" }),
      container,
      undefined,
      [pdf],
    )
  })

  it("still sends the wholesale confirmation email if Invoice Ninja fails", async () => {
    jest.mocked(issueWholesaleInvoice).mockRejectedValue(new Error("Invoice Ninja timeout"))
    const { container, logger } = makeContainer()

    await emailWholesaleOrderPlacedHandler({
      event: { name: "guirui.email.wholesale-order-placed", data: { id: "order_ws_1" } } as never,
      container: container as never,
      pluginOptions: {},
    })

    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("Invoice Ninja timeout"),
    )
    expect(runMetadata).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: "Wholesale Order Placed" }),
      container,
      undefined,
      undefined,
    )
  })

  it("logs a warning with the expected entity token env var when Invoice Ninja is unconfigured", async () => {
    jest.mocked(issueWholesaleInvoice).mockResolvedValue(undefined)
    const { container, logger } = makeContainer()

    await emailWholesaleOrderPlacedHandler({
      event: { name: "guirui.email.wholesale-order-placed", data: { id: "order_ws_1" } } as never,
      container: container as never,
      pluginOptions: {},
    })

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("INVOICENINJA_US_TOKEN"),
    )
    expect(runMetadata).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: "Wholesale Order Placed" }),
      container,
      undefined,
      undefined,
    )
  })
})
