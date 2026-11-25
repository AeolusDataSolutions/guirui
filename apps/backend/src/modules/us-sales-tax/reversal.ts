import type { BigNumberInput } from "@medusajs/framework/types"
import {
  ORDER_REVERSALS_METADATA_KEY,
  ORDER_TRANSACTION_METADATA_KEY,
} from "./constants"
import { toCents } from "./money"
import type { TaxEngine } from "./types"

export type ReversalOrder = {
  id: string
  currency_code: string
  metadata?: Record<string, unknown> | null
}

/** A refund as Medusa records it. `amount` is in major units and includes tax. */
export type ReversalRefund = {
  id: string
  amount: BigNumberInput
}

export type ReversalResult =
  | { refundId: string; status: "skipped_no_transaction" }
  | { refundId: string; status: "skipped_zero_amount" }
  | { refundId: string; status: "already_reversed" }
  | { refundId: string; status: "reversed"; reversalId: string }
  | { refundId: string; status: "failed"; message: string }

export type ReversalOutcome = {
  results: ReversalResult[]
  /** Refund id to reversal id: what the order already had plus what was just reversed. */
  reversals: Record<string, string>
}

export type ReversalLogger = { error: (message: string) => void }

/** Reads the reversals map from order metadata, keeping only string entries. */
export function readReversals(metadata: Record<string, unknown> | null | undefined): Record<string, string> {
  const value = metadata?.[ORDER_REVERSALS_METADATA_KEY]
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {}
  }
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  )
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Reverses Stripe tax for refunds, so tax liability falls when money goes back
 * to the customer. Each refund is handled on its own: one failure is logged and
 * the rest still go through. Safe to repeat, because a refund already in the
 * order's reversals map is skipped, the idempotency key is derived from the
 * refund, and Stripe's reference must be unique.
 */
export async function reverseRefundedOrderTax({
  order,
  refunds,
  engine,
  logger,
}: {
  order: ReversalOrder
  refunds: ReversalRefund[]
  engine: TaxEngine
  logger: ReversalLogger
}): Promise<ReversalOutcome> {
  const transactionId = order.metadata?.[ORDER_TRANSACTION_METADATA_KEY]
  const originalTransactionId =
    typeof transactionId === "string" && transactionId.length > 0 ? transactionId : null

  let reversals = readReversals(order.metadata)
  const results: ReversalResult[] = []

  for (const refund of refunds) {
    if (!originalTransactionId) {
      results.push({ refundId: refund.id, status: "skipped_no_transaction" })
      continue
    }
    if (Object.prototype.hasOwnProperty.call(reversals, refund.id)) {
      results.push({ refundId: refund.id, status: "already_reversed" })
      continue
    }
    const refundCents = toCents(refund.amount)
    if (refundCents <= 0) {
      results.push({ refundId: refund.id, status: "skipped_zero_amount" })
      continue
    }

    try {
      const reversal = await engine.createReversal({
        originalTransactionId,
        reference: `refund:${refund.id}`,
        idempotencyKey: `us-sales-tax-refund-${refund.id}`,
        flatAmountCents: -refundCents,
      })
      reversals = { ...reversals, [refund.id]: reversal.id }
      results.push({ refundId: refund.id, status: "reversed", reversalId: reversal.id })
    } catch (error: unknown) {
      const message = messageOf(error)
      logger.error(
        `[us-sales-tax] reversal failed for refund ${refund.id} on order ${order.id}: ${message}`
      )
      results.push({ refundId: refund.id, status: "failed", message })
    }
  }

  return { results, reversals }
}
