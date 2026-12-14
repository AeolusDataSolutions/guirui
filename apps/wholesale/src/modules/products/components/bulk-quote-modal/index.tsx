"use client"

import {
  submitBulkQuoteRequest,
  type BulkQuoteCadence,
  type BulkQuoteOrderType,
  type BulkQuoteTimeline,
} from "@/lib/data/bulk-quote"
import { useSession } from "@/lib/context/session-context"
import { QUOTE_QUANTITY } from "@/lib/util/price-breaks"
import Button from "@/modules/common/components/button"
import X from "@/modules/common/icons/x"
import * as Dialog from "@radix-ui/react-dialog"
import { clx } from "@medusajs/ui"
import { type FormEvent, useState } from "react"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  productTitle: string
  variantSku?: string | null
  initialQuantity: number
  currencyCode: string
}

const ORDER_TYPE_OPTIONS: { value: BulkQuoteOrderType; label: string }[] = [
  { value: "one_time", label: "One-time" },
  { value: "recurring", label: "Recurring" },
]

const CADENCE_OPTIONS: { value: BulkQuoteCadence; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "bimonthly", label: "Every 2 months" },
  { value: "quarterly", label: "Quarterly" },
]

const TIMELINE_OPTIONS: { value: BulkQuoteTimeline; label: string }[] = [
  { value: "within_2_weeks", label: "Within 2 weeks" },
  { value: "one_to_two_months", label: "1–2 months" },
  { value: "planning_ahead", label: "Planning ahead" },
]

const pillClass = (selected: boolean) =>
  clx(
    "cursor-pointer border px-3 py-1.5 text-xs transition-colors",
    selected
      ? "border-ink bg-ink text-paper font-medium"
      : "border-mist bg-paper text-ink hover:border-ink"
  )

export default function BulkQuoteModal({
  open,
  onOpenChange,
  productTitle,
  variantSku,
  initialQuantity,
  currencyCode,
}: Props) {
  const { customer } = useSession()
  const defaultQty = Math.max(initialQuantity, QUOTE_QUANTITY)

  const [quantity, setQuantity] = useState(String(defaultQty))
  const [orderType, setOrderType] = useState<BulkQuoteOrderType>("one_time")
  const [cadence, setCadence] = useState<BulkQuoteCadence>("monthly")
  const [timeline, setTimeline] = useState<BulkQuoteTimeline>("within_2_weeks")
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const companyName = customer?.employee?.company?.name
  const buyerName = [customer?.first_name, customer?.last_name]
    .filter(Boolean)
    .join(" ")
  const buyerEmail = customer?.email ?? ""

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedQty = Number.parseInt(quantity, 10)
    if (!Number.isFinite(parsedQty) || parsedQty < 1 || parsedQty > 10_000) {
      setError("Enter a quantity between 1 and 10,000 kg.")
      return
    }

    setSubmitting(true)
    setError(null)

    const result = await submitBulkQuoteRequest({
      product_title: productTitle,
      variant_sku: variantSku || undefined,
      quantity: parsedQty,
      order_type: orderType,
      cadence: orderType === "recurring" ? cadence : undefined,
      timeline,
      currency_code: currencyCode,
      notes: notes.trim() || undefined,
    })

    setSubmitting(false)
    if (result.ok) {
      setSent(true)
    } else {
      setError(result.error)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[1px]" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 border border-mist bg-paper p-6 text-ink shadow-xl focus:outline-none"
          data-testid="bulk-quote-modal"
        >
          <div className="flex items-start justify-between gap-4 border-b border-mist pb-4">
            <div>
              <Dialog.Title className="font-serif text-xl text-ink">
                Request a bulk quote
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-ink-muted">
                {productTitle}
                {variantSku ? ` · ${variantSku}` : ""}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="p-1 text-ink-muted hover:text-ink"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          {sent ? (
            <div className="space-y-4 pt-5" data-testid="bulk-quote-sent">
              <p className="text-sm leading-relaxed text-ink">
                Quote request sent. We&apos;ll reply to{" "}
                <span className="font-medium">{buyerEmail || "your email"}</span>{" "}
                within 1 business day with pricing and lead time.
              </p>
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => onOpenChange(false)}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 pt-4">
              {(buyerEmail || companyName) && (
                <p className="text-xs text-ink-muted">
                  Sending as{" "}
                  <span className="text-ink">
                    {[buyerName, companyName].filter(Boolean).join(" · ") ||
                      buyerEmail}
                  </span>
                  {buyerEmail && (buyerName || companyName)
                    ? ` (${buyerEmail})`
                    : ""}
                </p>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="bulk-quote-quantity"
                  className="block text-xs font-medium uppercase tracking-wider text-ink-muted"
                >
                  Estimated quantity (kg)
                </label>
                <input
                  id="bulk-quote-quantity"
                  name="quantity"
                  type="number"
                  min={1}
                  max={10000}
                  step={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  disabled={submitting}
                  className="storefront-field w-32 px-3 py-2 text-sm text-ink"
                  data-testid="bulk-quote-quantity"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Order type
                </span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Order type">
                  {ORDER_TYPE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={orderType === option.value}
                      onClick={() => setOrderType(option.value)}
                      disabled={submitting}
                      className={pillClass(orderType === option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                {orderType === "recurring" && (
                  <div className="flex flex-wrap gap-2 pt-1" role="radiogroup" aria-label="Recurring cadence">
                    {CADENCE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={cadence === option.value}
                        onClick={() => setCadence(option.value)}
                        disabled={submitting}
                        className={pillClass(cadence === option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium uppercase tracking-wider text-ink-muted">
                  Target delivery
                </span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Target delivery">
                  {TIMELINE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={timeline === option.value}
                      onClick={() => setTimeline(option.value)}
                      disabled={submitting}
                      className={pillClass(timeline === option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="bulk-quote-notes"
                  className="block text-xs font-medium uppercase tracking-wider text-ink-muted"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="bulk-quote-notes"
                  name="notes"
                  rows={2}
                  maxLength={2000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={submitting}
                  placeholder="Other grades you'd like included, white-label or custom packaging, or delivery notes."
                  className="storefront-field w-full resize-none px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70"
                  data-testid="bulk-quote-notes"
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-ember">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-mist pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onOpenChange(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={submitting}
                  disabled={submitting}
                  data-testid="bulk-quote-submit"
                >
                  Send quote request
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
