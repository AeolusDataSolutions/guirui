import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Label,
  Select,
  Table,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useId, useState } from "react"
import {
  canSubmitReject,
  canSubmitReply,
  listReviews,
  moderateReview,
  type AdminReview,
  type ModerationAction,
  type ReviewStatus,
} from "../../lib/api"

type StatusFilter = ReviewStatus | "all"

const PAGE_SIZE = 20

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
]

const STATUS_COLORS: Record<ReviewStatus, "orange" | "green" | "red"> = {
  pending: "orange",
  approved: "green",
  rejected: "red",
}

const formatDate = (value: string | null): string => {
  if (!value) {
    return "Not yet"
  }

  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

const isStatusFilter = (value: string): value is StatusFilter =>
  STATUS_OPTIONS.some((option) => option.value === value)

const ReviewDetail = ({
  review,
  busy,
  onModerate,
}: {
  review: AdminReview
  busy: boolean
  onModerate: (body: ModerationAction) => void
}) => {
  const rejectId = useId()
  const replyId = useId()
  const [rejectReason, setRejectReason] = useState("")
  const [replyDraft, setReplyDraft] = useState(review.reply_body ?? "")

  return (
    <>
      <Drawer.Header>
        <Drawer.Title>Review by {review.display_name}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body className="flex flex-col gap-y-6">
        <div className="flex flex-col gap-y-2">
          <Text size="small" leading="compact" weight="plus">
            {review.product_title ?? review.product_id}
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {review.rating} of 5 stars, {formatDate(review.created_at)}
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Order {review.order_id}
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {review.email}
          </Text>
        </div>

        <div className="flex flex-col gap-y-2">
          <Text size="small" leading="compact" weight="plus">
            {review.title ?? "No title"}
          </Text>
          <Text size="small" leading="normal">
            {review.body ?? "No written review"}
          </Text>
        </div>

        <div className="flex flex-col gap-y-2 rounded-lg bg-ui-bg-subtle p-4">
          <Text size="small" leading="compact" weight="plus">
            Private feedback, staff only
          </Text>
          <Text size="small" leading="normal" className="text-ui-fg-subtle">
            {review.private_feedback ?? "None left by the customer."}
          </Text>
        </div>

        <div className="flex flex-col gap-y-2">
          <Text size="small" leading="compact" weight="plus">
            Reject this review
          </Text>
          <Label htmlFor={rejectId} size="small" weight="plus">
            Reason for rejection
          </Label>
          <Textarea
            id={rejectId}
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            maxLength={500}
            disabled={busy}
          />
          <div>
            <Button
              size="small"
              variant="danger"
              disabled={busy || !canSubmitReject(rejectReason)}
              onClick={() =>
                onModerate({ action: "reject", reject_reason: rejectReason.trim() })
              }
            >
              Reject review
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-y-2">
          <Text size="small" leading="compact" weight="plus">
            Public reply
          </Text>
          {review.reply_body ? (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Replied {formatDate(review.replied_at)}
            </Text>
          ) : null}
          <Label htmlFor={replyId} size="small" weight="plus">
            Reply
          </Label>
          <Textarea
            id={replyId}
            value={replyDraft}
            onChange={(event) => setReplyDraft(event.target.value)}
            maxLength={2000}
            disabled={busy}
          />
          <div>
            <Button
              size="small"
              variant="secondary"
              disabled={busy || !canSubmitReply(replyDraft)}
              onClick={() =>
                onModerate({ action: "reply", reply_body: replyDraft.trim() })
              }
            >
              Save reply
            </Button>
          </div>
        </div>
      </Drawer.Body>
      <Drawer.Footer>
        <Drawer.Close asChild>
          <Button size="small" variant="secondary" disabled={busy}>
            Close
          </Button>
        </Drawer.Close>
        <Button
          size="small"
          variant="primary"
          disabled={busy || review.status === "approved"}
          isLoading={busy}
          onClick={() => onModerate({ action: "approve" })}
        >
          Approve
        </Button>
      </Drawer.Footer>
    </>
  )
}

const ReviewsPage = () => {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<StatusFilter>("pending")
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-reviews", status, offset],
    queryFn: () =>
      listReviews({
        status: status === "all" ? undefined : status,
        limit: PAGE_SIZE,
        offset,
      }),
  })

  const reviews = data?.reviews ?? []
  const count = data?.count ?? 0
  const selected = reviews.find((review) => review.id === selectedId) ?? null

  const moderate = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ModerationAction }) =>
      moderateReview(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-reviews"] })
      toast.success("Review updated")
    },
    onError: (mutationError: Error) => {
      toast.error("The review could not be saved", {
        description: mutationError.message,
      })
    },
  })

  const changeStatus = (value: string) => {
    if (isStatusFilter(value)) {
      setStatus(value)
      setOffset(0)
    }
  }

  const rangeStart = count === 0 ? 0 : offset + 1
  const rangeEnd = Math.min(offset + PAGE_SIZE, count)

  return (
    <Drawer
      open={selected !== null}
      onOpenChange={(open) => {
        if (!open) {
          setSelectedId(null)
        }
      }}
    >
      <div className="flex flex-col gap-y-4">
        <Container className="flex flex-col gap-y-3 px-6 py-4">
          <Heading level="h1">Reviews</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Publish every genuine review, whatever its rating. Reject only
            profanity or harassment, personal data, off-topic content, or
            health or disease claims. Apply the same rules to every rating.
          </Text>
        </Container>

        <Container className="p-0">
          <div className="flex items-center justify-between gap-x-4 px-6 py-4">
            <div className="flex items-center gap-x-2">
              <Label htmlFor="reviews-status-filter" size="small" weight="plus">
                Status
              </Label>
              <Select value={status} onValueChange={changeStatus}>
                <Select.Trigger id="reviews-status-filter" className="w-40">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {STATUS_OPTIONS.map((option) => (
                    <Select.Item key={option.value} value={option.value}>
                      {option.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {count === 0
                ? "No reviews"
                : `Showing ${rangeStart}-${rangeEnd} of ${count}`}
            </Text>
          </div>

          {isLoading ? (
            <div className="px-6 py-4">
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                Loading reviews...
              </Text>
            </div>
          ) : isError ? (
            <div className="px-6 py-4">
              <Text size="small" leading="compact" className="text-ui-fg-error">
                {error instanceof Error ? error.message : "Reviews could not be loaded."}
              </Text>
            </div>
          ) : reviews.length === 0 ? (
            <div className="px-6 py-4">
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                No reviews match this filter.
              </Text>
            </div>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Product</Table.HeaderCell>
                  <Table.HeaderCell>Rating</Table.HeaderCell>
                  <Table.HeaderCell>Title</Table.HeaderCell>
                  <Table.HeaderCell>Name</Table.HeaderCell>
                  <Table.HeaderCell>Email</Table.HeaderCell>
                  <Table.HeaderCell>Verified</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Date</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {reviews.map((review) => (
                  <Table.Row
                    key={review.id}
                    role="button"
                    tabIndex={0}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(review.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault()
                        setSelectedId(review.id)
                      }
                    }}
                  >
                    <Table.Cell>{review.product_title ?? review.product_id}</Table.Cell>
                    <Table.Cell>{review.rating} / 5</Table.Cell>
                    <Table.Cell>{review.title ?? "No title"}</Table.Cell>
                    <Table.Cell>{review.display_name}</Table.Cell>
                    <Table.Cell>{review.email}</Table.Cell>
                    <Table.Cell>
                      <Badge color={review.verified_purchase ? "blue" : "grey"} size="2xsmall">
                        {review.verified_purchase ? "Verified" : "Not verified"}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge color={STATUS_COLORS[review.status]} size="2xsmall">
                        {review.status}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>{formatDate(review.created_at)}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}

          <div className="flex items-center justify-end gap-x-2 px-6 py-4">
            <Button
              size="small"
              variant="secondary"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </Button>
            <Button
              size="small"
              variant="secondary"
              disabled={offset + PAGE_SIZE >= count}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </Button>
          </div>
        </Container>
      </div>

      <Drawer.Content>
        {selected ? (
          <ReviewDetail
            key={selected.id}
            review={selected}
            busy={moderate.isPending}
            onModerate={(body) => moderate.mutate({ id: selected.id, body })}
          />
        ) : null}
      </Drawer.Content>
    </Drawer>
  )
}

export const config = defineRouteConfig({
  label: "Reviews",
  icon: ChatBubbleLeftRight,
})

export default ReviewsPage
