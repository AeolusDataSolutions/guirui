"use client"

import Tag from "@/modules/common/components/tag"

const StatusTitles: Record<string, string> = {
  accepted: "Accepted",
  customer_rejected: "Customer rejected",
  merchant_rejected: "Merchant rejected",
  pending_merchant: "Pending merchant",
  pending_customer: "Pending customer",
}

const StatusStyles: Record<string, string> = {
  accepted: "border-ink text-ink",
  customer_rejected: "text-ink-muted",
  merchant_rejected: "text-ink-muted",
  pending_merchant: "text-ink-muted",
  pending_customer: "text-ink-muted",
}

export default function QuoteStatusBadge({ status }: { status: string }) {
  return <Tag className={StatusStyles[status]}>{StatusTitles[status]}</Tag>
}
