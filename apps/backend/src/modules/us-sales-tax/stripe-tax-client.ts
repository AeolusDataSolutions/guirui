import { MedusaError } from "@medusajs/framework/utils"
import { encodeStripeForm } from "./form-encode"
import {
  malformed,
  parseCalculation,
  parseJson,
  parseTransactionId,
  toStripeError,
} from "./stripe-parse"
import { StripeTaxError } from "./stripe-tax-error"
import { SHIPPING } from "./tax-codes"
import type {
  CalcInput,
  CalcResult,
  CreateReversalInput,
  CreateTransactionInput,
  TaxEngine,
} from "./types"

export { StripeTaxError } from "./stripe-tax-error"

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
      // Stripe rejects the calculation unless every line has a reference. Cart
      // lines carry none (the cache key must stay free of line ids), so a
      // positional one is used. Results are matched back to lines by position.
      line_items: lines.map((line, index) => ({
        amount: line.amount,
        quantity: line.quantity,
        tax_code: line.taxCode,
        reference: line.reference ?? `line_${index + 1}`,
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
    return parseTransactionId(json, status)
  }

  /** Reverses part of a transaction. `flatAmountCents` is negative and includes tax. */
  async createReversal({
    originalTransactionId,
    reference,
    idempotencyKey,
    flatAmountCents,
  }: CreateReversalInput): Promise<{ id: string }> {
    if (!Number.isInteger(flatAmountCents) || flatAmountCents >= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A Stripe tax reversal needs a negative whole number of cents"
      )
    }
    const body = encodeStripeForm({
      mode: "partial",
      original_transaction: originalTransactionId,
      reference,
      flat_amount: flatAmountCents,
    })
    const { status, json } = await this.post(
      "/v1/tax/transactions/create_reversal",
      body,
      idempotencyKey
    )
    return parseTransactionId(json, status)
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
      throw toStripeError(response.status, json)
    }
    if (json === undefined) {
      throw malformed("non-JSON", response.status)
    }
    return { status: response.status, json }
  }
}
