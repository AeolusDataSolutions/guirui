import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StandingOrderEvents, type StandingOrderEventData } from "../utils/standing-order/event-names"
import { buildStandingOrderNotices, type NoticeInput } from "../utils/standing-order/events"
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
}: SubscriberArgs<StandingOrderEventData>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const notifyEmail = process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL
    const input = await loadNoticeInput(container, name as NoticeInput["event"], data, notifyEmail)
    if (!input) {
      logger.warn(`[Standing order] ${name}: order ${data.id} not found; skipping its email`)
      return
    }
    if (!input.buyer.email) {
      logger.warn(`[Standing order] ${name}: order ${data.id} has no buyer email`)
    }
    for (const notice of buildStandingOrderNotices(input)) {
      await dispatchKlaviyoEvent(notice, logger)
    }
  } catch (error) {
    logger.error(`[Standing order] Error processing ${name} for ${data?.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: Object.values(StandingOrderEvents),
}
