import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, dispatchServiceEmails, isEmailDelivery } from "../email/dispatch"
import {
  StandingOrderEvents,
  type StandingOrderEventData,
  type StandingOrderNotStartedData,
} from "../utils/standing-order/event-names"
import { buildNotStartedNotice, buildStandingOrderNotices, type NoticeInput } from "../utils/standing-order/events"
import { NOT_STARTED_REASONS } from "../utils/standing-order/plan-from-order"
import { DEFAULT_WHOLESALE_NOTIFY_EMAIL } from "../utils/wholesale-events"
import { loadNoticeInput } from "../workflows/standing-order/notice-input"
import { reasonCodeOf } from "../workflows/standing-order/reason-code"

const DELIVERY_EVENT = "guirui.email.standing-order"
const NOT_STARTED_REASON_VALUES = new Set<string>(Object.values(NOT_STARTED_REASONS))

export default async function standingOrderNoticesHandler(
  args: SubscriberArgs<StandingOrderEventData | StandingOrderNotStartedData>,
) {
  const { event, container } = args
  const { data } = event
  const references = "order_id" in data
    ? {
        order_id: data.order_id,
        reason: NOT_STARTED_REASON_VALUES.has(data.reason) ? data.reason : "Setup needs attention.",
      }
    : {
        id: data.id,
        run_id: data.run_id,
        at: data.at,
        reason_code: reasonCodeOf(event.name, data.reason),
      }

  if (!(await isEmailDelivery(args, DELIVERY_EVENT, references))) return

  const notifyEmail = process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL
  if ("order_id" in data) {
    await dispatchServiceEmail(buildNotStartedNotice({
      orderId: data.order_id,
      reason: data.reason,
      notifyEmail,
    }), container)
    return
  }

  const name = event.metadata?.source_event as NoticeInput["event"]
  const input = await loadNoticeInput(container, name, data, notifyEmail)
  if (!input) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Standing order] ${name}: order ${data.id} not found; skipping its email`)
    return
  }

  await dispatchServiceEmails(buildStandingOrderNotices(input), container)
}

export const config: SubscriberConfig = {
  event: [...Object.values(StandingOrderEvents), DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
