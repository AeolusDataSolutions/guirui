import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  StandingOrderEvents,
  type StandingOrderEventData,
  type StandingOrderNotStartedData,
} from "../utils/standing-order/event-names"
import { buildNotStartedNotice, buildStandingOrderNotices, type NoticeInput } from "../utils/standing-order/events"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { DEFAULT_WHOLESALE_NOTIFY_EMAIL } from "../utils/wholesale-events"
import { loadNoticeInput } from "../workflows/standing-order/notice-input"

/**
 * Emails the buyer and the owner about a standing order through Klaviyo. A
 * failure is logged and never rethrown: the state it announces is stored.
 */
export default async function standingOrderNoticesHandler({
  event: { name, data },
  container,
}: SubscriberArgs<StandingOrderEventData | StandingOrderNotStartedData>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const id = data && "id" in data ? data.id : data?.order_id
  try {
    const notifyEmail = process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL
    if (name === StandingOrderEvents.NotStarted) {
      const { order_id, reason } = data as StandingOrderNotStartedData
      await dispatchKlaviyoEvent(buildNotStartedNotice({ orderId: order_id, reason, notifyEmail }), logger)
      return
    }
    const input = await loadNoticeInput(
      container,
      name as NoticeInput["event"],
      data as StandingOrderEventData,
      notifyEmail,
    )
    if (!input) {
      logger.warn(`[Standing order] ${name}: order ${id} not found; skipping its email`)
      return
    }
    if (!input.buyer.email) {
      logger.warn(`[Standing order] ${name}: order ${id} has no buyer email`)
    }
    for (const notice of buildStandingOrderNotices(input)) {
      await dispatchKlaviyoEvent(notice, logger)
    }
  } catch (error) {
    logger.error(`[Standing order] Error processing ${name} for ${id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: Object.values(StandingOrderEvents),
}
