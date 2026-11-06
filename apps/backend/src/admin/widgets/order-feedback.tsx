import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Badge, Container, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import {
  listOrderHelp,
  listReviews,
  type AdminHelpRequest,
  type AdminReview,
} from "../lib/api"

const REASON_LABELS: Record<AdminHelpRequest["reason"], string> = {
  damaged: "Damaged",
  wrong_item: "Wrong item",
  lost: "Lost",
  other: "Other",
}

const STATUS_COLORS: Record<AdminReview["status"], "orange" | "green" | "red"> = {
  pending: "orange",
  approved: "green",
  rejected: "red",
}

const formatDate = (value: string): string =>
  new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })

const EmptyState = ({ children }: { children: string }) => (
  <div className="px-6 py-4">
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {children}
    </Text>
  </div>
)

const ReviewRow = ({ review }: { review: AdminReview }) => (
  <div className="flex flex-col gap-y-1 px-6 py-4">
    <div className="flex items-center justify-between gap-x-2">
      <Text size="small" leading="compact" weight="plus">
        {review.product_title ?? review.product_id}
      </Text>
      <Badge color={STATUS_COLORS[review.status]} size="2xsmall">
        {review.status}
      </Badge>
    </div>
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {review.rating} of 5 stars, {review.display_name}, {formatDate(review.created_at)}
    </Text>
    {review.title ? (
      <Text size="small" leading="compact" weight="plus">
        {review.title}
      </Text>
    ) : null}
    {review.body ? (
      <Text size="small" leading="normal">
        {review.body}
      </Text>
    ) : null}
    {review.private_feedback ? (
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        Private feedback, staff only: {review.private_feedback}
      </Text>
    ) : null}
  </div>
)

const HelpRow = ({
  request,
  itemNames,
}: {
  request: AdminHelpRequest
  itemNames: Map<string, string>
}) => {
  const items = request.item_ids.map((id) => itemNames.get(id) ?? id)

  return (
    <div className="flex flex-col gap-y-2 px-6 py-4">
      <div className="flex items-center justify-between gap-x-2">
        <Text size="small" leading="compact" weight="plus">
          {REASON_LABELS[request.reason]}
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {formatDate(request.created_at)}
        </Text>
      </div>
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        Items: {items.length ? items.join(", ") : "None listed"}
      </Text>
      <Text size="small" leading="normal">
        {request.note}
      </Text>
      {request.photos.length ? (
        <div className="flex flex-wrap gap-2">
          {request.photos.map((photo, index) => (
            <a
              key={photo.id}
              href={photo.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open photo ${index + 1} for help request ${request.id}`}
              className="block"
            >
              <img
                src={photo.url}
                alt={`Photo ${index + 1} from the customer`}
                className="h-16 w-16 rounded-md object-cover"
              />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  )
}

const OrderFeedbackWidget = ({
  data: order,
}: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const reviewsQuery = useQuery({
    queryKey: ["admin-order-feedback-reviews", order.id],
    queryFn: () => listReviews({ order_id: order.id, limit: 50 }),
  })

  const helpQuery = useQuery({
    queryKey: ["admin-order-feedback-help", order.id],
    queryFn: () => listOrderHelp({ order_id: order.id, limit: 50 }),
  })

  const itemNames = new Map<string, string>(
    (order.items ?? []).map((item) => [
      item.id,
      item.variant_title
        ? `${item.product_title ?? item.title} (${item.variant_title})`
        : (item.product_title ?? item.title),
    ])
  )

  const reviews = reviewsQuery.data?.reviews ?? []
  const helpRequests = helpQuery.data?.help_requests ?? []

  return (
    <div className="flex flex-col gap-y-4">
      <Container className="p-0">
        <div className="px-6 py-4">
          <Text size="small" leading="compact" weight="plus">
            Reviews for this order
          </Text>
        </div>
        {reviewsQuery.isLoading ? (
          <EmptyState>Loading reviews...</EmptyState>
        ) : reviewsQuery.isError ? (
          <EmptyState>Reviews could not be loaded.</EmptyState>
        ) : reviews.length === 0 ? (
          <EmptyState>No reviews have been left for this order yet.</EmptyState>
        ) : (
          reviews.map((review) => <ReviewRow key={review.id} review={review} />)
        )}
      </Container>

      <Container className="p-0">
        <div className="px-6 py-4">
          <Text size="small" leading="compact" weight="plus">
            Help requests
          </Text>
        </div>
        {helpQuery.isLoading ? (
          <EmptyState>Loading help requests...</EmptyState>
        ) : helpQuery.isError ? (
          <EmptyState>Help requests could not be loaded.</EmptyState>
        ) : helpRequests.length === 0 ? (
          <EmptyState>The customer has not asked for help with this order.</EmptyState>
        ) : (
          helpRequests.map((request) => (
            <HelpRow key={request.id} request={request} itemNames={itemNames} />
          ))
        )}
      </Container>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.after",
})

export default OrderFeedbackWidget
