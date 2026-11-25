import { MedusaError } from "@medusajs/framework/utils"
import { encodeStripeForm } from "./form-encode"
import { SHIPPING } from "./tax-codes"
import type {
  CalcInput,
  CalcLineResult,
  CalcResult,
  CreateTransactionInput,
  TaxEngine,
} from "./types"

const DEFAULT_API_VERSION = "2026-11-18.endive"
const DEFAULT_BASE_URL = "https://api.stripe.com"
const DEFAULT_TIMEOUT_MS = 10_000

/** The slice of fetch's Response this client relies on. */
export type FetchResponse = {
  ok: boolean
  status: number
  text(): Promise<string>
}

export type FetchFn = (url: string, init: RequestInit) => Promise<FetchResponse>

export type StripeTaxClientOptions = {
  apiKey: string
  apiVersion?: string
  baseUrl?: string
  timeoutMs?: number
  fetchFn?: FetchFn
}

export type StripeTaxErrorDetails = {
  status: number
  code?: string
  type?: string
}

/** A failed or unusable Stripe Tax API response. */
export class StripeTaxError extends Error {
  readonly status: number
  readonly code?: string
  readonly type?: string

  constructor(message: string, { status, code, type }: StripeTaxErrorDetails) {
    super(message)
    this.name = "StripeTaxError"
    this.status = status
    this.code = code
    this.type = type
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

function malformed(what: string, status: number): StripeTaxError {
  return new StripeTaxError(`Stripe returned an unexpected ${what} response`, {
    status,
    code: "malformed_response",
  })
}

function parseLineResult(value: unknown): CalcLineResult | null {
  if (!isRecord(value)) {
    return null
  }
  const { amount, amount_tax: amountTax } = value
  if (
    typeof amount !== "number" ||
    typeof amountTax !== "number" ||
    !Number.isFinite(amount) ||
    !Number.isFinite(amountTax)
  ) {
    return null
  }
  return { amount, amountTax }
}

function parseCalculation(body: unknown, request: CalcInput, status: number): CalcResult {
  if (!isRecord(body)) {
    throw malformed("calculation", status)
  }
  const id = optionalString(body.id)
  const lineItems = body.line_items
  if (!id || !isRecord(lineItems) || !Array.isArray(lineItems.data)) {
    throw malformed("calculation", status)
  }
  if (lineItems.has_more === true) {
    throw new StripeTaxError("Stripe returned a paginated line item list", {
      status,
      code: "line_items_paginated",
    })
  }
  if (lineItems.data.length !== request.lines.length) {
    throw new StripeTaxError(
      `Stripe returned ${lineItems.data.length} line items for ${request.lines.length} requested`,
      { status, code: "line_count_mismatch" }
    )
  }

  const lines: CalcLineResult[] = []
  for (const entry of lineItems.data) {
    const line = parseLineResult(entry)
    if (!line) {
      throw malformed("calculation line", status)
    }
    lines.push(line)
  }

  let shipping: CalcLineResult | null = null
  if (request.shippingCents > 0) {
    shipping = parseLineResult(body.shipping_cost)
    if (!shipping) {
      throw malformed("calculation shipping", status)
    }
  }

  const totalTax =
    lines.reduce((sum, line) => sum + line.amountTax, 0) + (shipping?.amountTax ?? 0)

  return { id, lines, shipping, totalTax }
}

/** Calls the Stripe Tax REST API with form-encoded bodies. No SDK dependency. */
export class StripeTaxClient implements TaxEngine {
  private readonly authorization: string
  private readonly apiVersion: string
  private readonly baseUrl: string
  private readonly timeoutMs: number
  private readonly fetchFn: FetchFn

  constructor({
    apiKey,
    apiVersion = DEFAULT_API_VERSION,
    baseUrl = DEFAULT_BASE_URL,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchFn = fetch as FetchFn,
  }: StripeTaxClientOptions) {
    if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A Stripe API key is required for Stripe Tax"
      )
    }
    this.authorization = `Basic ${Buffer.from(`${apiKey}:`).toString("base64")}`
    this.apiVersion = apiVersion
    this.baseUrl = baseUrl
    this.timeoutMs = timeoutMs
    this.fetchFn = fetchFn
  }

  async calculate(input: CalcInput): Promise<CalcResult> {
    const { address, lines, shippingCents, currency } = input
    const body = encodeStripeForm({
      currency,
      customer_details: {
        address: {
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postal_code: address.postalCode,
          country: address.country,
        },
        address_source: "shipping",
      },
      line_items: lines.map((line) => ({
        amount: line.amount,
        quantity: line.quantity,
        tax_code: line.taxCode,
        reference: line.reference,
      })),
      shipping_cost:
        shippingCents > 0 ? { amount: shippingCents, tax_code: SHIPPING } : undefined,
      expand: ["line_items"],
    })

    const { status, json } = await this.post("/v1/tax/calculations", body)
    return parseCalculation(json, input, status)
  }

  async createTransaction({
    calculationId,
    reference,
    idempotencyKey,
  }: CreateTransactionInput): Promise<{ id: string }> {
    const body = encodeStripeForm({ calculation: calculationId, reference })
    const { status, json } = await this.post(
      "/v1/tax/transactions/create_from_calculation",
      body,
      idempotencyKey
    )

    const id = isRecord(json) ? optionalString(json.id) : undefined
    if (!id) {
      throw malformed("transaction", status)
    }
    return { id }
  }

  private async post(
    path: string,
    body: string,
    idempotencyKey?: string
  ): Promise<{ status: number; json: unknown }> {
    const headers: Record<string, string> = {
      Authorization: this.authorization,
      "Stripe-Version": this.apiVersion,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    }

    let response: FetchResponse
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(this.timeoutMs),
      })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "request failed"
      throw new StripeTaxError(`Could not reach Stripe: ${message}`, {
        status: 0,
        code: "network_error",
      })
    }

    const json = parseJson(await response.text())
    if (!response.ok) {
      throw this.toError(response.status, json)
    }
    if (json === undefined) {
      throw malformed("non-JSON", response.status)
    }
    return { status: response.status, json }
  }

  private toError(status: number, json: unknown): StripeTaxError {
    const details = isRecord(json) && isRecord(json.error) ? json.error : undefined
    return new StripeTaxError(
      optionalString(details?.message) ?? `Stripe request failed with status ${status}`,
      {
        status,
        code: optionalString(details?.code),
        type: optionalString(details?.type),
      }
    )
  }
}
