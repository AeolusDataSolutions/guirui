import { Check, XMark } from "@medusajs/icons"
import { IconButton, toast, usePrompt } from "@medusajs/ui"
import {
  ApprovalStatusType,
  ApprovalType,
} from "../../../../types/approval/module"
import {
  useUpdateApproval,
  type ApprovalCart,
} from "../../../hooks/api/approvals"

export const ApprovalActions = ({ cart }: { cart: ApprovalCart }) => {
  const prompt = usePrompt()
  const approval = cart.approvals?.find(
    (item) =>
      item.type === ApprovalType.SALES_MANAGER &&
      item.status === ApprovalStatusType.PENDING,
  )
  const { mutate, isPending } = useUpdateApproval(approval?.id)

  if (!approval || cart.approval_status.status !== ApprovalStatusType.PENDING) {
    return null
  }

  const confirm = async (status: ApprovalStatusType, action: string) => {
    if (
      await prompt({
        title: `${action} this cart?`,
        description: "This action cannot be undone.",
      })
    ) {
      mutate(status, { onError: (error) => toast.error(error.message) })
    }
  }

  return (
    <div className="flex gap-2">
      <IconButton
        aria-label="Reject cart"
        disabled={isPending}
        onClick={() => confirm(ApprovalStatusType.REJECTED, "Reject")}
      >
        <XMark />
      </IconButton>
      <IconButton
        aria-label="Approve cart"
        disabled={isPending}
        onClick={() => confirm(ApprovalStatusType.APPROVED, "Approve")}
      >
        <Check />
      </IconButton>
    </div>
  )
}
