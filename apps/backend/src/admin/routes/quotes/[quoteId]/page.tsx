import { JsonViewSection } from "@medusajs/dashboard/components"
import { CheckCircleSolid } from "@medusajs/icons"
import {
  Button,
  Container,
  Heading,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { Link, useParams } from "react-router-dom"
import { useOrderPreview } from "../../../hooks/api/order-preview"
import {
  useQuote,
  useRejectQuote,
  useSendQuote,
} from "../../../hooks/api/quotes"
import {
  CostBreakdown,
  QuoteDetailsHeader,
  QuoteItems,
  QuoteTotal,
} from "../components/quote-details"
import { QuoteMessages } from "../components/quote-messages"

const QuoteDetails = () => {
  const { quoteId } = useParams()
  const prompt = usePrompt()
  const { t } = useTranslation()
  const { quote, isPending, error } = useQuote(quoteId!)
  const {
    order: preview,
    isLoading: isPreviewLoading,
    error: previewError,
  } = useOrderPreview(quote?.draft_order_id ?? "", undefined, {
    enabled: Boolean(quote?.draft_order_id),
  })
  const { mutate: sendQuote, isPending: isSending } = useSendQuote(quoteId!)
  const { mutate: rejectQuote, isPending: isRejecting } = useRejectQuote(
    quoteId!,
  )

  if (isPending || isPreviewLoading) {
    return <Text role="status">Loading quote…</Text>
  }

  if (error || previewError || !quote?.draft_order || !preview) {
    return (
      <Text role="alert">
        {error?.message ||
          previewError?.message ||
          "Quote preview unavailable."}
      </Text>
    )
  }

  const canSend = ["pending_merchant", "customer_rejected"].includes(
    quote.status,
  )
  const canReject = ![
    "customer_rejected",
    "merchant_rejected",
    "accepted",
  ].includes(quote.status)
  const company = quote.customer?.employee?.company
  const customer = quote.customer
  const busy = isSending || isRejecting

  const handleSendQuote = async () => {
    if (
      await prompt({
        title: "Send quote?",
        description: "This sets the quote to Pending Customer.",
        variant: "confirmation",
        confirmText: t("actions.continue"),
        cancelText: t("actions.cancel"),
      })
    ) {
      sendQuote(undefined, {
        onSuccess: () => toast.success("Quote sent"),
        onError: (error) => toast.error(error.message),
      })
    }
  }

  const handleRejectQuote = async () => {
    if (
      await prompt({
        title: "Reject quote?",
        description: "This closes the customer's quote request.",
        confirmText: t("actions.continue"),
        cancelText: t("actions.cancel"),
        variant: "danger",
      })
    ) {
      rejectQuote(undefined, {
        onSuccess: () => toast.success("Quote rejected"),
        onError: (error) => toast.error(error.message),
      })
    }
  }

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {quote.status === "accepted" && (
          <Container className="flex items-center justify-between gap-2 px-6 py-4">
            <Text size="small">
              <CheckCircleSolid className="mr-2 inline" />
              Quote accepted by customer
            </Text>
            <Button asChild size="small">
              <Link to={`/orders/${quote.draft_order_id}`}>View order</Link>
            </Button>
          </Container>
        )}
        <Container className="divide-y divide-dashed p-0">
          <QuoteDetailsHeader quote={quote} />
          <QuoteItems order={quote.draft_order} preview={preview} />
          <CostBreakdown order={quote.draft_order} />
          <QuoteTotal order={quote.draft_order} preview={preview} />
          {(canReject || canSend) && (
            <div className="flex justify-end gap-2 px-6 py-4">
              {canReject && (
                <Button
                  size="small"
                  variant="secondary"
                  onClick={handleRejectQuote}
                  disabled={busy}
                >
                  Reject quote
                </Button>
              )}
              {canSend && (
                <Button size="small" onClick={handleSendQuote} disabled={busy}>
                  Send quote
                </Button>
              )}
            </div>
          )}
        </Container>
        <QuoteMessages quote={quote} preview={preview} />
        <JsonViewSection data={quote} />
      </div>
      <div className="flex flex-col gap-3 xl:w-80">
        <Container className="divide-y p-0">
          <Heading level="h2" className="px-6 py-4">
            Customer
          </Heading>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-6 py-4 text-sm">
            <dt>Email</dt>
            <dd className="break-all">
              {customer?.id ? (
                <Link
                  className="hover:underline"
                  to={`/customers/${customer.id}`}
                >
                  {customer.email}
                </Link>
              ) : (
                "—"
              )}
            </dd>
            <dt>Phone</dt>
            <dd>{customer?.phone || "—"}</dd>
          </dl>
        </Container>
        <Container className="divide-y p-0">
          <Heading level="h2" className="px-6 py-4">
            Company
          </Heading>
          <div className="px-6 py-4 text-sm">
            {company?.id ? (
              <Link className="hover:underline" to={`/companies/${company.id}`}>
                {company.name}
              </Link>
            ) : (
              "—"
            )}
          </div>
        </Container>
      </div>
    </div>
  )
}

export default QuoteDetails
