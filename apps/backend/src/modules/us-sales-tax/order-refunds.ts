import type { BigNumberInput } from "@medusajs/framework/types"
import type { ReversalRefund } from "./reversal"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : []
}

function isAmount(value: unknown): value is BigNumberInput {
  return typeof value === "number" || typeof value === "string" || isRecord(value)
}

/**
 * Flattens every refund of every payment on an order, read with query.graph as
 * `payment_collections.payments.refunds.*`. This is how a cancel's refunds are
 * found, because cancelling an order creates refunds without a payment.refunded
 * event. The query result is loosely typed, so every level is narrowed and null
 * entries are dropped. A refund with no usable amount is kept with amount 0, so
 * it is reported as skipped instead of vanishing.
 */
export function refundsFromOrder(order: unknown): ReversalRefund[] {
  if (!isRecord(order)) {
    return []
  }

  return rows(order.payment_collections)
    .flatMap((collection) => rows(collection.payments))
    .flatMap((payment) => rows(payment.refunds))
    .filter((refund) => typeof refund.id === "string")
    .map((refund) => ({
      id: refund.id as string,
      amount: isAmount(refund.amount) ? refund.amount : 0,
    }))
}
