import type {
  BigNumberInput,
  ItemTaxCalculationLine,
  ShippingTaxCalculationLine,
  TaxCalculationContext,
} from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { toUsAddress } from "./address"
import { US_SALES_TAX_CONTEXT_KEY } from "./constants"
import { toCents, toQuantity } from "./money"
import { DEFAULT } from "./tax-codes"
import type { Address } from "./types"

export type PlannedLine = {
  id: string
  /** Line total in cents. Lines at zero are never sent to Stripe. */
  cents: number
  quantity: number
  taxCode: string
}

export type PlannedShipping = { id: string; cents: number }

export type TaxPlan = {
  currency: string
  address: Address
  items: PlannedLine[]
  shipping: PlannedShipping[]
  /** Sum of the positive shipping amounts, sent as Stripe's single shipping cost. */
  shippingCents: number
}

type ContextLine = {
  id: string
  quantity: number
  unit_price: BigNumberInput
  tax_code: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isContextLine(value: unknown): value is ContextLine {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.quantity === "number" &&
    typeof value.tax_code === "string" &&
    (typeof value.unit_price === "number" ||
      typeof value.unit_price === "string" ||
      isRecord(value.unit_price))
  )
}

/** Reads the lines the setTaxLineContext hook put in additional_context. */
export function readContextLines(additionalContext: unknown): ContextLine[] {
  if (!isRecord(additionalContext)) {
    return []
  }
  const entry = additionalContext[US_SALES_TAX_CONTEXT_KEY]
  if (!isRecord(entry) || !Array.isArray(entry.lines)) {
    return []
  }
  return entry.lines.filter(isContextLine)
}

function itemsFrom(
  itemLines: ItemTaxCalculationLine[],
  contextLines: ContextLine[]
): PlannedLine[] {
  if (itemLines.length === 0) {
    return contextLines.map((line) => ({
      id: line.id,
      quantity: toQuantity(line.quantity),
      cents: toCents(MathBN.mult(line.unit_price, line.quantity)),
      taxCode: line.tax_code,
    }))
  }

  const taxCodes = new Map(contextLines.map((line) => [line.id, line.tax_code]))
  return itemLines.map(({ line_item: item }) => {
    const quantity = toQuantity(item.quantity)
    return {
      id: item.id,
      quantity,
      cents: toCents(MathBN.mult(item.unit_price ?? 0, quantity)),
      taxCode: taxCodes.get(item.id) ?? DEFAULT,
    }
  })
}

function shippingFrom(
  shippingLines: ShippingTaxCalculationLine[],
  context: TaxCalculationContext
): PlannedShipping[] {
  if (shippingLines.length > 0) {
    return shippingLines.map(({ shipping_line: line }) => ({
      id: line.id,
      cents: toCents(line.unit_price),
    }))
  }
  return (context.shipping_methods ?? []).map((method) => ({
    id: method.id,
    cents: toCents(method.amount),
  }))
}

/**
 * Plans one Stripe calculation covering every item and the shipping, whichever
 * of them Medusa asked about in this call. Medusa asks for items and shipping
 * separately, so the missing half is taken from the hook context and the cart's
 * shipping methods. Returns null when there is nothing to calculate.
 */
export function buildTaxPlan(
  itemLines: ItemTaxCalculationLine[],
  shippingLines: ShippingTaxCalculationLine[],
  context: TaxCalculationContext
): TaxPlan | null {
  const address = toUsAddress(context.address)
  if (!address) {
    return null
  }

  const items = itemsFrom(itemLines, readContextLines(context.additional_context))
  const shipping = shippingFrom(shippingLines, context)
  const currency = (
    itemLines[0]?.line_item.currency_code ??
    shippingLines[0]?.shipping_line.currency_code ??
    "usd"
  ).toLowerCase()

  if (!items.some((line) => line.cents > 0)) {
    return null
  }

  return {
    currency,
    address,
    items,
    shipping,
    shippingCents: shipping.reduce(
      (sum, entry) => (entry.cents > 0 ? sum + entry.cents : sum),
      0
    ),
  }
}
