import type { BigNumberInput } from "@medusajs/framework/types"
import { MathBN, MedusaError } from "@medusajs/framework/utils"
import { isUsCountry, toUsAddress } from "./address"
import { ORDER_TRANSACTION_METADATA_KEY } from "./constants"
import { toCents, toQuantity } from "./money"
import { taxCodeForProduct } from "./tax-codes"
import type { CalcInput, CalcLineInput, TaxEngine } from "./types"

/**
 * Medusa rounds tax per line and Stripe per calculation, so with discounts the
 * two can drift by about a cent per line. Allow one cent for each line Stripe
 * taxed (shipping included), and never less than one cent.
 */
export function mismatchToleranceCents(input: CalcInput): number {
  return Math.max(1, input.lines.length + (input.shippingCents > 0 ? 1 : 0))
}

export type CommitOrderItem = {
  id: string
  quantity: BigNumberInput
  product_handle?: string | null
  product_type?: string | null
  /** Line total after discounts, including tax (major units). */
  total: BigNumberInput
  tax_total: BigNumberInput
  is_giftcard?: boolean | null
}

export type CommitShippingMethod = {
  id: string
  total: BigNumberInput
  tax_total: BigNumberInput
}

export type CommitOrderAddress = {
  country_code?: string | null
  province?: string | null
  city?: string | null
  postal_code?: string | null
  address_1?: string | null
  address_2?: string | null
}

/** An order as read with query.graph. All money is in major units. */
export type CommitOrder = {
  id: string
  currency_code: string
  metadata?: Record<string, unknown> | null
  tax_total: BigNumberInput
  shipping_address?: CommitOrderAddress | null
  items?: CommitOrderItem[] | null
  shipping_methods?: CommitShippingMethod[] | null
}

export type CommitResult =
  | { status: "already_committed" }
  | { status: "skipped" }
  | {
      status: "committed"
      transactionId: string
      stripeTaxCents: number
      medusaTaxCents: number
    }

export type WarnLogger = { warn: (message: string) => void }

/** Amount after discounts and before tax, in cents. */
function taxableCents(total: BigNumberInput, taxTotal: BigNumberInput): number {
  return toCents(MathBN.sub(total, taxTotal))
}

function toCalcLines(items: CommitOrderItem[]): CalcLineInput[] {
  return items
    .filter((item) => !item.is_giftcard)
    .map((item) => ({
      amount: taxableCents(item.total, item.tax_total),
      quantity: toQuantity(item.quantity),
      taxCode: taxCodeForProduct({
        handle: item.product_handle,
        productType: item.product_type,
      }),
      reference: item.id,
    }))
    .filter((line) => line.amount > 0)
}

/**
 * Builds the Stripe calculation for a placed order from what the customer
 * actually paid: each line's total minus its tax. Throws for a US order that
 * has no usable postal code or state, which Stripe could not tax either.
 */
export function buildOrderCalcInput(order: CommitOrder): CalcInput {
  const raw = order.shipping_address
  const address = raw ? toUsAddress({ ...raw, province_code: raw.province }) : null
  if (!address) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Order ${order.id} has no US shipping address with a postal code`
    )
  }

  const shippingCents = (order.shipping_methods ?? []).reduce((sum, method) => {
    const cents = taxableCents(method.total, method.tax_total)
    return cents > 0 ? sum + cents : sum
  }, 0)

  return {
    currency: order.currency_code.toLowerCase(),
    address,
    lines: toCalcLines(order.items ?? []),
    shippingCents,
  }
}

/**
 * Records a placed US order as a Stripe tax transaction so Stripe's reports and
 * filings include it. Safe to call twice: an order that already carries a
 * transaction id is skipped, and the idempotency key is derived from the order.
 */
export async function commitOrderTax({
  order,
  engine,
  logger,
}: {
  order: CommitOrder
  engine: TaxEngine
  logger: WarnLogger
}): Promise<CommitResult> {
  if (order.metadata?.[ORDER_TRANSACTION_METADATA_KEY]) {
    return { status: "already_committed" }
  }
  if (!isUsCountry(order.shipping_address?.country_code)) {
    return { status: "skipped" }
  }

  const input = buildOrderCalcInput(order)
  if (input.lines.length === 0) {
    return { status: "skipped" }
  }

  const calculation = await engine.calculate(input)
  const stripeTaxCents = calculation.totalTax
  const medusaTaxCents = toCents(order.tax_total)
  if (Math.abs(stripeTaxCents - medusaTaxCents) > mismatchToleranceCents(input)) {
    logger.warn(
      `[us-sales-tax] order ${order.id}: Stripe calculated ${stripeTaxCents} cents of tax but the order collected ${medusaTaxCents} cents`
    )
  }

  const transaction = await engine.createTransaction({
    calculationId: calculation.id,
    reference: order.id,
    idempotencyKey: `us-sales-tax-commit-${order.id}`,
  })

  return {
    status: "committed",
    transactionId: transaction.id,
    stripeTaxCents,
    medusaTaxCents,
  }
}
