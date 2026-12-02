import type { MedusaResponse } from "@medusajs/framework/http"
import { ChangeRefused } from "../../../workflows/standing-order/change"

/**
 * Runs a buyer's change and answers a refusal with its status and message.
 * Medusa's own error handler would replace the message of a conflict.
 */
export async function refusalAware(res: MedusaResponse, work: () => Promise<void>): Promise<void> {
  try {
    await work()
  } catch (error) {
    if (error instanceof ChangeRefused) {
      res.status(error.status).json({
        type: error.status === 409 ? "conflict" : "invalid_data",
        message: error.message,
      })
      return
    }
    throw error
  }
}
