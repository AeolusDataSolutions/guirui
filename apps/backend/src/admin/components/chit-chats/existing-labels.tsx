import { Badge, Button, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  cancelLabel,
  chitChatsQueryKey,
  errorText,
  formatCad,
  type ChitChatsLabel,
} from "../../lib/chit-chats"
import { safeHttpUrl } from "../../lib/ambassador-format"

const LabelRow = ({ orderId, label }: { orderId: string; label: ChitChatsLabel }) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  const cancel = useMutation({
    mutationFn: () => cancelLabel(orderId, label.fulfillment_id),
    onSuccess: async () => {
      toast.success("Label canceled and refund requested")
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: chitChatsQueryKey(orderId) }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order"] }),
      ])
    },
    onError: (error) => toast.error(errorText(error)),
  })

  const onCancel = async () => {
    const confirmed = await prompt({
      title: "Cancel and refund this label?",
      description:
        "The fulfillment is canceled and Chit Chats is asked to refund the postage.",
      confirmText: "Cancel and refund",
      cancelText: "Keep label",
    })
    if (confirmed) {
      cancel.mutate()
    }
  }

  const trackingUrl = label.tracking_url ? safeHttpUrl(label.tracking_url) : null
  const pdfUrl = label.label_pdf_url ? safeHttpUrl(label.label_pdf_url) : null

  return (
    <div className="flex flex-col gap-y-2 px-6 py-4">
      <div className="flex items-center justify-between gap-x-2">
        <Text size="small" leading="compact" weight="plus">
          {label.postage_type.replace(/_/g, " ")}
        </Text>
        <Text size="small" leading="compact">
          {formatCad(label.amount_cad)}
        </Text>
      </div>
      {label.unavailable ? (
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Live status could not be loaded from Chit Chats.
        </Text>
      ) : (
        <div className="flex items-center gap-x-2">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Status
          </Text>
          <Badge size="2xsmall" color="grey">
            {label.status ? label.status.replace(/_/g, " ") : "unknown"}
          </Badge>
        </div>
      )}
      {label.tracking_number ? (
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Tracking:{" "}
          {trackingUrl ? (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="text-ui-fg-interactive"
            >
              {label.tracking_number}
            </a>
          ) : (
            label.tracking_number
          )}
        </Text>
      ) : null}
      <div className="flex items-center gap-x-2">
        {pdfUrl ? (
          <Button size="small" variant="secondary" asChild>
            <a href={pdfUrl} target="_blank" rel="noreferrer">
              Open label
            </a>
          </Button>
        ) : null}
        {label.shipped ? null : (
          <Button
            size="small"
            variant="secondary"
            onClick={onCancel}
            isLoading={cancel.isPending}
            disabled={cancel.isPending}
          >
            Cancel and refund
          </Button>
        )}
      </div>
    </div>
  )
}

export const ExistingLabels = ({
  orderId,
  labels,
}: {
  orderId: string
  labels: ChitChatsLabel[]
}) => (
  <>
    {labels.map((label) => (
      <LabelRow key={label.fulfillment_id} orderId={orderId} label={label} />
    ))}
  </>
)
