import { MedusaError } from "@medusajs/framework/utils"
import { ORDER_REVERSALS_METADATA_KEY } from "./constants"
import {
  readReversals,
  reverseRefundedOrderTax,
  type ReversalOrder,
  type ReversalRefund,
  type ReversalResult,
} from "./reversal"
import type { TaxEngine } from "./types"

export type RunnerLogger = {
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
}

export type ReverseAndRecordInput = {
  orderId: string
  refunds: ReversalRefund[]
  /**
   * Loads the order with `id, currency_code, metadata`. Called once to decide
   * what to reverse and again right before saving, so it must read the current
   * order each time.
   */
  queryOrder: (orderId: string) => Promise<ReversalOrder | null | undefined>
  /** Persists the complete new metadata object for the order. */
  saveMetadata: (orderId: string, metadata: Record<string, unknown>) => Promise<void>
  engine: TaxEngine
  logger: RunnerLogger
}

type ReversedResult = Extract<ReversalResult, { status: "reversed" }>

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * The metadata to save: the order's current metadata, with the reversals map
 * being whatever is already there plus the refunds just reversed. Taking the
 * union keeps entries a concurrent writer added since the first read.
 */
function mergeReversals(
  current: Record<string, unknown> | null | undefined,
  reversed: ReversedResult[]
): Record<string, unknown> {
  const added = Object.fromEntries(reversed.map((result) => [result.refundId, result.reversalId]))
  return { ...current, [ORDER_REVERSALS_METADATA_KEY]: { ...readReversals(current), ...added } }
}

/** Records the reversals against the order's current metadata, not the first read. */
async function recordReversals(
  input: Pick<ReverseAndRecordInput, "orderId" | "queryOrder" | "saveMetadata">,
  reversed: ReversedResult[]
): Promise<void> {
  const latest = await input.queryOrder(input.orderId)
  if (!latest) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "the order could not be found again to record the reversals"
    )
  }
  await input.saveMetadata(input.orderId, mergeReversals(latest.metadata, reversed))
}

/**
 * The flow both refund paths share: load the order, reverse Stripe tax for each
 * refund, and record the new reversals in the order's metadata. The caller
 * decides where the refunds came from (a payment.refunded event, or a cancelled
 * order) and how metadata is saved. Never throws: every failure is logged with
 * a `[us-sales-tax]` prefix and the refund itself stands. Returns what happened
 * to each refund, or an empty list when it could not get that far.
 */
export async function reverseAndRecordRefunds({
  orderId,
  refunds,
  queryOrder,
  saveMetadata,
  engine,
  logger,
}: ReverseAndRecordInput): Promise<ReversalResult[]> {
  if (refunds.length === 0) {
    return []
  }

  try {
    const order = await queryOrder(orderId)
    if (!order) {
      logger.warn(`[us-sales-tax] order ${orderId} not found, nothing to reverse`)
      return []
    }

    const { results } = await reverseRefundedOrderTax({ order, refunds, engine, logger })

    for (const result of results) {
      if (result.status === "skipped_no_transaction") {
        logger.warn(
          `[us-sales-tax] order ${orderId} has no Stripe tax transaction recorded, so refund ${result.refundId} was not reversed`
        )
      }
    }

    const reversed = results.filter((result): result is ReversedResult => result.status === "reversed")
    if (reversed.length === 0) {
      return results
    }

    try {
      await recordReversals({ orderId, queryOrder, saveMetadata }, reversed)
    } catch (error: unknown) {
      const pairs = reversed.map((r) => `${r.refundId}=${r.reversalId}`).join(", ")
      logger.error(
        `[us-sales-tax] reversed ${reversed.length} refund(s) on order ${orderId} in Stripe but could not record them (${pairs}): ${messageOf(error)}`
      )
      return results
    }

    logger.info(`[us-sales-tax] reversed tax for ${reversed.length} refund(s) on order ${orderId}`)
    return results
  } catch (error: unknown) {
    logger.error(`[us-sales-tax] reversal failed for order ${orderId}: ${messageOf(error)}`)
    return []
  }
}
