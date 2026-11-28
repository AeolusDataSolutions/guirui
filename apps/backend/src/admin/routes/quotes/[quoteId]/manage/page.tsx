import { Text } from "@medusajs/ui"
import { useParams } from "react-router-dom"
import { RouteFocusModal } from "../../../../components/common/modals/route-focus-modal/route-focus-modal"
import { useQuote } from "../../../../hooks/api/quotes"
import { ManageQuoteForm } from "../../components"

const QuoteManage = () => {
  const { quoteId } = useParams()
  const { quote, isPending, error } = useQuote(quoteId!)

  if (isPending) {
    return <Text role="status">Loading quote…</Text>
  }

  if (error || !quote?.draft_order) {
    return <Text role="alert">{error?.message ?? "Quote unavailable."}</Text>
  }

  if (
    !["pending_merchant", "customer_rejected", "merchant_rejected"].includes(
      quote.status,
    )
  ) {
    return (
      <Text role="status">
        Quote editing is unavailable while its status is{" "}
        {quote.status.replaceAll("_", " ")}.
      </Text>
    )
  }

  return (
    <RouteFocusModal>
      <ManageQuoteForm order={quote.draft_order} />
    </RouteFocusModal>
  )
}

export default QuoteManage
