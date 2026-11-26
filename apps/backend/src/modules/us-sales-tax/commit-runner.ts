import { MedusaError } from "@medusajs/framework/utils"
import { commitOrderTax, type CommitOrder, type CommitResult } from "./commit"
import { ORDER_TRANSACTION_METADATA_KEY } from "./constants"
import type { TaxEngine } from "./types"

export type CommitRunnerLogger = {
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
}

export type CommitAndRecordInput = {
  orderId: string
  /** Loads the order with everything commitOrderTax reads. */
  loadOrder: (orderId: string) => Promise<CommitOrder | null | undefined>
  /** Loads the order's current metadata, called again right before saving. */
  loadMetadata: (
    orderId: string
  ) => Promise<{ metadata?: Record<string, unknown> | null } | null | undefined>
  /** Persists the complete new metadata object for the order. */
  saveMetadata: (orderId: string, metadata: Record<string, unknown>) => Promise<void>
  engine: TaxEngine
  logger: CommitRunnerLogger
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Records a placed order in Stripe, then marks it with the transaction id. The
 * marker is merged into the order's metadata as it is when saving, not as it
 * was before the two Stripe round trips, so a concurrent writer (such as the
 * flight credit subscriber) does not lose its keys. This is still a short
 * read-then-write window, not a lock. Never throws: every failure is logged
 * with a `[us-sales-tax]` prefix and the order stands. Returns null when the
 * commit could not be attempted.
 */
export async function commitAndRecordOrderTax({
  orderId,
  loadOrder,
  loadMetadata,
  saveMetadata,
  engine,
  logger,
}: CommitAndRecordInput): Promise<CommitResult | null> {
  try {
    const order = await loadOrder(orderId)
    if (!order) {
      logger.warn(`[us-sales-tax] order ${orderId} not found, nothing to commit`)
      return null
    }

    const result = await commitOrderTax({ order, engine, logger })
    if (result.status !== "committed") {
      return result
    }

    try {
      const latest = await loadMetadata(orderId)
      if (!latest) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          "the order could not be found again to record the transaction"
        )
      }
      await saveMetadata(orderId, {
        ...latest.metadata,
        [ORDER_TRANSACTION_METADATA_KEY]: result.transactionId,
      })
    } catch (error: unknown) {
      logger.error(
        `[us-sales-tax] committed order ${orderId} in Stripe as ${result.transactionId} but could not record it: ${messageOf(error)}`
      )
      return result
    }

    logger.info(
      `[us-sales-tax] committed order ${orderId} as ${result.transactionId} (${result.stripeTaxCents} cents of tax)`
    )
    return result
  } catch (error: unknown) {
    logger.error(`[us-sales-tax] commit failed for order ${orderId}: ${messageOf(error)}`)
    return null
  }
}
