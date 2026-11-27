import { ArchiveBox, ArrowUturnLeft, Check, XMark } from "@medusajs/icons"
import {
  Button,
  Checkbox,
  Label,
  Prompt,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useId, useState, type ReactNode } from "react"
import type { QueryCompany } from "../../../../types"
import type { Action } from "../../../components/common/action-menu"
import { useReviewCompany } from "../../../hooks/api/companies"
import {
  availableActions,
  type ReviewAction,
} from "../../../lib/company-status"

const review = {
  approve: {
    label: "Approve",
    icon: <Check />,
    description: "This company will gain access to wholesale ordering.",
    success: "Company approved",
  },
  reject: {
    label: "Reject",
    icon: <XMark />,
    description: "This company will be denied access to wholesale ordering.",
    success: "Company rejected",
  },
  suspend: {
    label: "Suspend",
    icon: <ArchiveBox />,
    description:
      "This company will lose access to wholesale ordering until reinstated.",
    success: "Company suspended",
  },
  reinstate: {
    label: "Reinstate",
    icon: <ArrowUturnLeft />,
    description: "This company will regain access to wholesale ordering.",
    success: "Company reinstated",
  },
} as const

type CompanyReviewActionsProps = {
  company: Pick<
    QueryCompany,
    "id" | "name" | "status" | "tax_exempt" | "resale_certificate_file_id"
  >
  renderActions?: (actions: Action[]) => ReactNode
}

export const CompanyReviewActions = ({
  company,
  renderActions,
}: CompanyReviewActionsProps) => {
  const [action, setAction] = useState<ReviewAction | null>(null)
  const [taxExempt, setTaxExempt] = useState(company.tax_exempt)
  const [message, setMessage] = useState("")
  const fieldId = useId()
  const taxExemptId = useId()
  const { mutateAsync, isPending, error, reset } = useReviewCompany(company.id)
  const actions = availableActions(company.status)

  const openPrompt = (nextAction: ReviewAction) => {
    reset()
    setMessage("")
    setTaxExempt(company.tax_exempt)
    setAction(nextAction)
  }

  const confirm = async () => {
    if (!action || isPending || !actions.includes(action)) {
      return
    }

    const value = message.trim() || undefined

    try {
      if (action === "approve") {
        await mutateAsync({
          action,
          body: { tax_exempt: taxExempt, notes: value },
        })
      } else if (action === "reinstate") {
        await mutateAsync({ action, body: {} })
      } else {
        await mutateAsync({ action, body: { reason: value } })
      }

      setAction(null)
      toast.success(review[action].success)
    } catch {
      // Keep the prompt and entered values available for retry.
    }
  }

  return (
    <>
      {renderActions ? (
        renderActions(
          actions.map((key) => ({
            label: review[key].label,
            icon: review[key].icon,
            onClick: () => openPrompt(key),
          })),
        )
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {actions.map((key) => (
            <Button
              key={key}
              size="small"
              variant="secondary"
              onClick={() => openPrompt(key)}
            >
              {review[key].label}
            </Button>
          ))}
          {company.resale_certificate_file_id && (
            <Button asChild size="small" variant="transparent">
              <a
                href={`/admin/companies/${encodeURIComponent(company.id)}/resale-certificate`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View resale certificate
              </a>
            </Button>
          )}
        </div>
      )}
      {action && (
        <Prompt
          open
          onOpenChange={(open) => {
            if (!open && !isPending) {
              setAction(null)
            }
          }}
        >
          <Prompt.Content>
            <Prompt.Header>
              <Prompt.Title>
                {review[action].label} {company.name}?
              </Prompt.Title>
              <Prompt.Description>
                {review[action].description}
              </Prompt.Description>
            </Prompt.Header>
            {action !== "reinstate" && (
              <div className="flex flex-col gap-3 px-6 pt-4">
                {action === "approve" && (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={taxExemptId}
                      checked={taxExempt}
                      disabled={isPending}
                      onCheckedChange={(checked) =>
                        setTaxExempt(checked === true)
                      }
                    />
                    <Label htmlFor={taxExemptId}>Mark tax exempt</Label>
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <Label htmlFor={fieldId}>
                    {action === "approve"
                      ? "Internal notes (optional)"
                      : "Reason (optional)"}
                  </Label>
                  <Textarea
                    id={fieldId}
                    value={message}
                    maxLength={2000}
                    disabled={isPending}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </div>
              </div>
            )}
            {!actions.includes(action) && (
              <Text
                role="alert"
                size="small"
                className="px-6 pb-4 text-ui-fg-error"
              >
                Company status changed. Choose an available action.
              </Text>
            )}
            {error && (
              <Text
                role="alert"
                size="small"
                className="px-6 pb-4 text-ui-fg-error"
              >
                {error.message}
              </Text>
            )}
            <Prompt.Footer>
              <Prompt.Cancel disabled={isPending}>Cancel</Prompt.Cancel>
              <Button
                size="small"
                variant={
                  action === "reject" || action === "suspend"
                    ? "danger"
                    : "primary"
                }
                disabled={!actions.includes(action)}
                isLoading={isPending}
                onClick={confirm}
              >
                {review[action].label}
              </Button>
            </Prompt.Footer>
          </Prompt.Content>
        </Prompt>
      )}
    </>
  )
}
