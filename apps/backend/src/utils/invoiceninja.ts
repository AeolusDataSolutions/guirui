import { formatOrderNumber } from "../modules/order-code/utils/format"
import { formatSubdivisionCode } from "./address"

const DEFAULT_TIMEOUT_MS = 15_000
const MAX_PDF_BYTES = 5 * 1024 * 1024

export type InvoiceNinjaEntity = "us" | "ca"

export type InvoiceNinjaConfig = {
  apiUrl: string
  token: string
  entity: InvoiceNinjaEntity
}

export type InvoiceAddressInput = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

export type InvoiceCompanyInput = {
  id: string
  name?: string | null
  email?: string | null
  phone?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  zip?: string | null
  country?: string | null
  us_ein?: string | null
  ca_gst_hst_number?: string | null
  tax_exempt?: boolean | null
}

export type InvoiceLineItemInput = {
  product_title?: string | null
  title?: string | null
  variant_sku?: string | null
  quantity: number | string
  unit_price?: number | string | null
}

export type WholesaleInvoiceOrderInput = {
  id: string
  display_id?: number | null
  order_code?: { code?: string | null } | null
  created_at?: string | Date | null
  email?: string | null
  currency_code?: string | null
  subtotal?: number | string | null
  shipping_total?: number | string | null
  tax_total?: number | string | null
  discount_total?: number | string | null
  total?: number | string | null
  metadata?: Record<string, unknown> | null
  billing_address?: InvoiceAddressInput | null
  shipping_address?: InvoiceAddressInput | null
  items?: (InvoiceLineItemInput | null | undefined)[] | null
}

export type IssuedWholesaleInvoice = {
  entity: InvoiceNinjaEntity
  invoiceId: string
  invoiceNumber: string
  invitationKey: string
  pdf: {
    filename: string
    contentType: "application/pdf"
    content: string
  }
}

type FetchLike = typeof fetch

type InvoiceNinjaClientRecord = {
  id: string
  id_number?: string | null
}

type InvoiceNinjaInvoiceRecord = {
  id: string
  number?: string | null
  invitations?: { key?: string | null }[] | null
}

function asNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return 0
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : 0
  }
  if (value && typeof value === "object") {
    const obj = value as { numeric_?: unknown; value?: unknown }
    if (obj.numeric_ !== undefined) return asNumber(obj.numeric_)
    if (obj.value !== undefined) return asNumber(obj.value)
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

function stringMeta(metadata: Record<string, unknown> | null | undefined, key: string): string {
  const value = metadata?.[key]
  return typeof value === "string" ? value.trim() : ""
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function isoDate(value: string | Date | null | undefined): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10)
    }
  }
  return new Date().toISOString().slice(0, 10)
}

function safeInvoiceFilename(invoiceNumber: string): string {
  const cleaned = invoiceNumber.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "")
  return `invoice-${cleaned || "wholesale"}.pdf`
}

export function resolveInvoiceNinjaEntity(
  order: Pick<WholesaleInvoiceOrderInput, "currency_code" | "shipping_address">,
): InvoiceNinjaEntity {
  const currency = order.currency_code?.trim().toLowerCase()
  if (currency === "cad") return "ca"
  if (currency === "usd") return "us"
  const country = order.shipping_address?.country_code?.trim().toLowerCase()
  return country === "ca" ? "ca" : "us"
}

export function readInvoiceNinjaConfig(
  entity: InvoiceNinjaEntity,
  env: NodeJS.ProcessEnv = process.env,
): InvoiceNinjaConfig | undefined {
  const rawUrl = env.INVOICENINJA_API_URL?.trim()
  if (!rawUrl) return undefined

  const token =
    entity === "ca"
      ? env.INVOICENINJA_CA_TOKEN?.trim()
      : env.INVOICENINJA_US_TOKEN?.trim()
  if (!token) return undefined

  return {
    apiUrl: rawUrl.replace(/\/+$/, ""),
    token,
    entity,
  }
}

async function requestJson<T>(
  fetchFn: FetchLike,
  config: InvoiceNinjaConfig,
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  const response = await fetchFn(`${config.apiUrl}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "X-API-TOKEN": config.token,
      "X-Requested-With": "XMLHttpRequest",
      Accept: "application/json",
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`Invoice Ninja ${init.method ?? "GET"} ${path} failed with status ${response.status}`)
  }

  return (await response.json()) as T
}

async function findOrCreateClient(
  fetchFn: FetchLike,
  config: InvoiceNinjaConfig,
  order: WholesaleInvoiceOrderInput,
  company: InvoiceCompanyInput,
): Promise<string> {
  const search = await requestJson<{ data?: InvoiceNinjaClientRecord[] }>(
    fetchFn,
    config,
    `/api/v1/clients?id_number=${encodeURIComponent(company.id)}&is_deleted=false&per_page=10`,
  )
  const existing = search.data?.find((client) => client.id_number === company.id)
  if (existing?.id) return existing.id

  const billing = order.billing_address ?? order.shipping_address
  const shipping = order.shipping_address ?? order.billing_address
  const primaryEmail = order.email?.trim() || company.email?.trim() || ""
  const invoiceRecipient = stringMeta(order.metadata, "invoice_recipient")

  const contacts: Record<string, unknown>[] = []
  if (primaryEmail) {
    contacts.push({
      first_name: billing?.first_name?.trim() || "",
      last_name: billing?.last_name?.trim() || "",
      email: primaryEmail,
      phone: billing?.phone?.trim() || company.phone?.trim() || "",
      send_invoice: true,
    })
  }
  if (
    invoiceRecipient &&
    looksLikeEmail(invoiceRecipient) &&
    invoiceRecipient.toLowerCase() !== primaryEmail.toLowerCase()
  ) {
    contacts.push({
      email: invoiceRecipient,
      send_invoice: true,
    })
  }

  const created = await requestJson<{ data?: InvoiceNinjaClientRecord }>(
    fetchFn,
    config,
    "/api/v1/clients",
    {
      method: "POST",
      body: {
        name: company.name?.trim() || billing?.company?.trim() || primaryEmail || company.id,
        id_number: company.id,
        vat_number: config.entity === "ca" ? company.ca_gst_hst_number?.trim() || "" : "",
        phone: company.phone?.trim() || billing?.phone?.trim() || "",
        address1: billing?.address_1?.trim() || company.address?.trim() || "",
        address2: billing?.address_2?.trim() || "",
        city: billing?.city?.trim() || company.city?.trim() || "",
        state: formatSubdivisionCode(billing?.province) || formatSubdivisionCode(company.state),
        postal_code: billing?.postal_code?.trim() || company.zip?.trim() || "",
        shipping_address1: shipping?.address_1?.trim() || "",
        shipping_address2: shipping?.address_2?.trim() || "",
        shipping_city: shipping?.city?.trim() || "",
        shipping_state: formatSubdivisionCode(shipping?.province),
        shipping_postal_code: shipping?.postal_code?.trim() || "",
        contacts,
      },
    },
  )

  if (!created.data?.id) {
    throw new Error(`Invoice Ninja client creation returned no id for company ${company.id}`)
  }
  return created.data.id
}

function buildLineItems(
  order: WholesaleInvoiceOrderInput,
  entity: InvoiceNinjaEntity,
): Record<string, unknown>[] {
  const lines: Record<string, unknown>[] = []

  for (const item of order.items ?? []) {
    if (!item) continue
    const quantity = asNumber(item.quantity)
    if (quantity <= 0) continue

    const productTitle = item.product_title?.trim()
    const variantTitle = item.title?.trim()
    const notes =
      productTitle && variantTitle && variantTitle !== productTitle
        ? `${productTitle} — ${variantTitle}`
        : productTitle || variantTitle || "Wholesale Item"

    lines.push({
      product_key: item.variant_sku?.trim() || "",
      notes,
      cost: roundMoney(asNumber(item.unit_price)),
      quantity,
    })
  }

  const shippingTotal = roundMoney(asNumber(order.shipping_total))
  if (shippingTotal > 0) {
    lines.push({
      product_key: "SHIPPING",
      notes: "Shipping",
      cost: shippingTotal,
      quantity: 1,
    })
  }

  const discountTotal = roundMoney(asNumber(order.discount_total))
  if (discountTotal > 0) {
    lines.push({
      product_key: "DISCOUNT",
      notes: "Discount",
      cost: -discountTotal,
      quantity: 1,
    })
  }

  const taxTotal = roundMoney(asNumber(order.tax_total))
  if (taxTotal > 0) {
    lines.push({
      product_key: "TAX",
      notes: entity === "ca" ? "GST/HST" : "Sales Tax",
      cost: taxTotal,
      quantity: 1,
    })
  }

  return lines
}

function buildPublicNotes(
  order: WholesaleInvoiceOrderInput,
  company: InvoiceCompanyInput,
  entity: InvoiceNinjaEntity,
): string {
  const parts: string[] = []
  const orderNotes = stringMeta(order.metadata, "notes")
  if (orderNotes) parts.push(orderNotes)

  const invoiceRecipient = stringMeta(order.metadata, "invoice_recipient")
  if (invoiceRecipient && !looksLikeEmail(invoiceRecipient)) {
    parts.push(`Invoice recipient: ${invoiceRecipient}`)
  }

  const costCenter = stringMeta(order.metadata, "cost_center")
  const requisition = stringMeta(order.metadata, "requisition_number")
  if (costCenter && requisition) {
    parts.push(`Cost center: ${costCenter}`)
  }

  const taxTotal = roundMoney(asNumber(order.tax_total))
  if (entity === "us" && taxTotal === 0 && company.tax_exempt) {
    parts.push("Tax-exempt — Sale for resale (certificate on file).")
  }

  return parts.join("\n")
}

async function downloadInvoicePdf(
  fetchFn: FetchLike,
  config: InvoiceNinjaConfig,
  invitationKey: string,
  invoiceNumber: string,
): Promise<IssuedWholesaleInvoice["pdf"]> {
  const response = await fetchFn(
    `${config.apiUrl}/api/v1/invoice/${encodeURIComponent(invitationKey)}/download`,
    {
      method: "GET",
      headers: {
        "X-API-TOKEN": config.token,
        "X-Requested-With": "XMLHttpRequest",
        Accept: "application/pdf",
      },
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    },
  )

  if (!response.ok) {
    throw new Error(`Invoice Ninja PDF download failed with status ${response.status}`)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length || buffer.length > MAX_PDF_BYTES) {
    throw new Error(`Invoice Ninja PDF size invalid (${buffer.length} bytes)`)
  }

  return {
    filename: safeInvoiceFilename(invoiceNumber),
    contentType: "application/pdf",
    content: buffer.toString("base64"),
  }
}

export async function issueWholesaleInvoice(
  order: WholesaleInvoiceOrderInput,
  company: InvoiceCompanyInput,
  options: { env?: NodeJS.ProcessEnv; fetchFn?: FetchLike } = {},
): Promise<IssuedWholesaleInvoice | undefined> {
  const entity = resolveInvoiceNinjaEntity(order)
  const config = readInvoiceNinjaConfig(entity, options.env)
  if (!config) return undefined

  const fetchFn = options.fetchFn ?? fetch
  const invoiceNumber = formatOrderNumber(order) || order.id

  const existingId = stringMeta(order.metadata, "invoiceninja_invoice_id")
  const existingKey = stringMeta(order.metadata, "invoiceninja_invitation_key")
  const existingNumber = stringMeta(order.metadata, "invoiceninja_invoice_number") || invoiceNumber
  if (existingId && existingKey) {
    const pdf = await downloadInvoicePdf(fetchFn, config, existingKey, existingNumber)
    return {
      entity,
      invoiceId: existingId,
      invoiceNumber: existingNumber,
      invitationKey: existingKey,
      pdf,
    }
  }

  // Idempotency fallback if an earlier attempt created the invoice before order metadata saved.
  const existingSearch = await requestJson<{ data?: InvoiceNinjaInvoiceRecord[] }>(
    fetchFn,
    config,
    `/api/v1/invoices?number=${encodeURIComponent(invoiceNumber)}&is_deleted=false&per_page=5`,
  )
  let invoice = existingSearch.data?.find((candidate) => candidate.number === invoiceNumber)

  if (!invoice) {
    const clientId = await findOrCreateClient(fetchFn, config, order, company)
    const poNumber =
      stringMeta(order.metadata, "requisition_number") ||
      stringMeta(order.metadata, "cost_center")

    const created = await requestJson<{ data?: InvoiceNinjaInvoiceRecord }>(
      fetchFn,
      config,
      "/api/v1/invoices?mark_sent=true&paid=true",
      {
        method: "POST",
        body: {
          client_id: clientId,
          number: invoiceNumber,
          date: isoDate(order.created_at),
          po_number: poNumber,
          public_notes: buildPublicNotes(order, company, entity),
          line_items: buildLineItems(order, entity),
        },
      },
    )
    invoice = created.data
  }

  const invitationKey = invoice?.invitations?.find((inv) => inv?.key)?.key?.trim()
  if (!invoice?.id || !invitationKey) {
    throw new Error(`Invoice Ninja invoice response missing id or invitation key for ${invoiceNumber}`)
  }

  const finalNumber = invoice.number?.trim() || invoiceNumber
  const pdf = await downloadInvoicePdf(fetchFn, config, invitationKey, finalNumber)

  return {
    entity,
    invoiceId: invoice.id,
    invoiceNumber: finalNumber,
    invitationKey,
    pdf,
  }
}
