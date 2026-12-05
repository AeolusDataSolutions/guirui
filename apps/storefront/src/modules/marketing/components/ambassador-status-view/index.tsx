"use client"

import type { AmbassadorStatusData } from "@lib/data/ambassador-status"
import { useState } from "react"

function formatMoney(amount: number, currencyCode: string): string {
  const code = currencyCode.toUpperCase()
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      currencyDisplay: "code",
    }).format(amount)
  } catch {
    return `${code} ${amount.toFixed(2)}`
  }
}

export default function AmbassadorStatusView({
  data,
}: {
  data: AmbassadorStatusData
}) {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)
  const { ambassador, currencies, payouts, as_of: asOf } = data

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedUrl(url)
      setTimeout(() => setCopiedUrl((cur) => (cur === url ? null : cur)), 2000)
    } catch {
      setCopiedUrl(null)
    }
  }

  return (
    <div
      className="flex flex-col gap-8"
      data-testid="ambassador-status-dashboard"
    >
      <div className="flex flex-col gap-4 border border-hairline bg-paper p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-storefront-small text-ink-muted">
              Your code
            </span>
            <span className="font-mono text-xl font-semibold text-ink">
              {ambassador.code}
            </span>
          </div>
          <span className="text-storefront-small text-ink-muted">
            Status: {ambassador.status === "active" ? "Active" : "Ended"}
          </span>
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline pt-4 text-storefront-small">
          <div className="flex justify-between gap-4">
            <span className="text-ink-muted">Payout method</span>
            <span className="text-ink">{ambassador.payout_method}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-ink-muted">Payout email</span>
            <span className="text-ink break-all">{ambassador.payout_to}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline pt-4">
          <span className="text-storefront-small font-medium text-ink">
            Your referral links
          </span>
          {ambassador.share_links.map(({ country, url }) => (
            <div
              key={country}
              className="flex flex-wrap items-center justify-between gap-3 border border-hairline px-3 py-2"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-xs text-ink-muted">{country}</span>
                <span className="text-storefront-small text-ink break-all">
                  {url}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyLink(url)}
                className="btn-ink shrink-0"
              >
                {copiedUrl === url ? "Copied" : `Copy ${country}`}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="display text-storefront-section text-ink">
            Accrued balance
          </h2>
          <span className="text-storefront-small text-ink-muted">
            As of {asOf}
          </span>
        </div>

        {currencies.length === 0 ? (
          <p className="border border-hairline bg-paper p-6 text-storefront-small text-ink-soft">
            No referred orders recorded yet. Share your link to start earning
            15% on qualifying first orders.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {currencies.map((cur) => (
              <div
                key={cur.currency_code}
                className="flex flex-col gap-4 border border-hairline bg-paper p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-storefront-small font-medium text-ink">
                    Ready for next payout ({cur.currency_code.toUpperCase()})
                  </span>
                  <span className="font-mono text-lg font-semibold text-ink">
                    {formatMoney(cur.balance, cur.currency_code)}
                  </span>
                </div>

                <p className="text-storefront-small text-ink-muted">
                  {cur.meets_threshold
                    ? `Above the ${formatMoney(cur.threshold, cur.currency_code)} payout minimum — scheduled for the next monthly run.`
                    : `Balances under ${formatMoney(cur.threshold, cur.currency_code)} roll over to the next month and never expire.`}
                </p>

                <div className="grid gap-3 border-t border-hairline pt-4 small:grid-cols-3 text-storefront-small">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-ink-muted">
                      Pending (30-day window)
                    </span>
                    <span className="text-ink font-medium">
                      {formatMoney(cur.pending_commission, cur.currency_code)} (
                      {cur.pending_order_count}{" "}
                      {cur.pending_order_count === 1 ? "order" : "orders"})
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-ink-muted">Lifetime earned</span>
                    <span className="text-ink font-medium">
                      {formatMoney(cur.lifetime_commission, cur.currency_code)}{" "}
                      ({cur.eligible_order_count}{" "}
                      {cur.eligible_order_count === 1 ? "order" : "orders"})
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-ink-muted">Total paid</span>
                    <span className="text-ink font-medium">
                      {formatMoney(cur.total_paid, cur.currency_code)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="display text-storefront-section text-ink">
          Payout history
        </h2>
        {payouts.length === 0 ? (
          <p className="border border-hairline bg-paper p-6 text-storefront-small text-ink-soft">
            No payouts sent yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-hairline bg-paper">
            <table className="w-full text-left text-storefront-small">
              <thead className="border-b border-hairline text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Paid on</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {payouts.map((payout) => (
                  <tr key={payout.id}>
                    <td className="px-4 py-3 text-ink">{payout.period}</td>
                    <td className="px-4 py-3 text-ink font-medium">
                      {formatMoney(payout.amount, payout.currency_code)}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      {payout.reference || "—"}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      {String(payout.paid_at).slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
