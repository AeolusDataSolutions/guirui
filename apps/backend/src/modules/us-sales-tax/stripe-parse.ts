import { StripeTaxError } from "./stripe-tax-error"
import type { CalcInput, CalcLineResult, CalcResult } from "./types"

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

export function malformed(what: string, status: number): StripeTaxError {
  return new StripeTaxError(`Stripe returned an unexpected ${what} response`, {
    status,
    code: "malformed_response",
  })
}

/** Builds the error for a non-2xx response from Stripe's `{ error: {...} }` body. */
export function toStripeError(status: number, json: unknown): StripeTaxError {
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

/** Reads the id of a created tax transaction or reversal. */
export function parseTransactionId(body: unknown, status: number): { id: string } {
  const id = isRecord(body) ? optionalString(body.id) : undefined
  if (!id) {
    throw malformed("transaction", status)
  }
  return { id }
}

/** Validates a calculation response against the request it answers. */
export function parseCalculation(body: unknown, request: CalcInput, status: number): CalcResult {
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
