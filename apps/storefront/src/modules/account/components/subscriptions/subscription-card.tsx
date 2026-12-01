import { convertToLocale } from "@lib/util/money"
import type {
  SubscriptionDetail,
  SubscriptionOrderLike,
  SubscriptionSummary,
} from "@lib/util/subscription-types"
import {
  formatCadence,
  formatRenewalDate,
  getSubscriptionDisplayState,
} from "@lib/util/subscriptions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import StateBadge from "./state-badge"

type SubscriptionCardProps = {
  summary: SubscriptionSummary
  detail: SubscriptionDetail | null
  /** Most recent order of this subscription; its total is the price shown. */
  latestOrder: SubscriptionOrderLike | null
}

export default function SubscriptionCard({
  summary,
  detail,
  latestOrder,
}: SubscriptionCardProps) {
  const state = getSubscriptionDisplayState(summary)
  const nextRenewal = formatRenewalDate(
    summary.effective_next_renewal_at ?? summary.next_renewal_at
  )
  const showRenewal = state === "active" || state === "past_due"
  const title = summary.product_title ?? "Subscription"
  const detailHref = `/account/subscriptions/${summary.id}`

  return (
    <li
      className="border-t border-mist pt-6 flex flex-col gap-5"
      data-testid="subscription-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-mist">
        <div className="flex flex-col gap-1">
          <h2 className="editorial-heading text-storefront-mobile-heading">{title}</h2>
          {summary.variant_title && (
            <span className="label-eyebrow">
              {summary.variant_title}
            </span>
          )}
        </div>
        <StateBadge subscription={summary} />
      </div>

      <dl className="grid grid-cols-1 small:grid-cols-3 gap-4 text-sm">
        <div>
          <dt className="label-eyebrow">Delivered</dt>
          <dd className="mt-1 text-ink">
            {detail ? formatCadence(detail) : "On a schedule"}
          </dd>
        </div>
        <div>
          <dt className="label-eyebrow">Next renewal</dt>
          <dd className="mt-1 text-ink">
            {showRenewal && nextRenewal
              ? nextRenewal
              : state === "paused"
              ? "Paused"
              : "None scheduled"}
          </dd>
        </div>
        <div>
          <dt className="label-eyebrow">Last order total</dt>
          <dd className="mt-1 tabular-nums text-ink">
            {latestOrder && latestOrder.total !== null
              ? convertToLocale({
                  amount: latestOrder.total,
                  currency_code: latestOrder.currency_code,
                })
              : "Not available"}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        {state === "past_due" && (
          <LocalizedClientLink
            href={`${detailHref}#payment`}
            className="btn-ink"
            data-testid="fix-payment-link"
          >
            Fix payment
          </LocalizedClientLink>
        )}
        <LocalizedClientLink
          href={detailHref}
          className={state === "past_due" ? "btn-secondary" : "btn-ink"}
          data-testid="manage-subscription-link"
        >
          Manage subscription
        </LocalizedClientLink>
      </div>
    </li>
  )
}
