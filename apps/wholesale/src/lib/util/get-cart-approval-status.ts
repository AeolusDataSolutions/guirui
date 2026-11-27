import { features } from "@/lib/features"
import { ApprovalStatusType, ApprovalType } from "@/types/approval"
import type { B2BCart } from "@/types"

export const getCartApprovalStatus = (cart: B2BCart | null) => {
  const defaultStatus = {
    isPendingAdminApproval: false,
    isPendingSalesManagerApproval: false,
    isFullyApproved: false,
    isRejected: false,
    isCompleted: false,
  }

  if (!features.approvals || !cart?.approvals?.length) return defaultStatus

  if (cart.completed_at) {
    return { ...defaultStatus, isCompleted: true }
  }

  const approvals = cart.approvals

  const isPendingAdminApproval = approvals.some(
    (approval) =>
      approval?.status === ApprovalStatusType.PENDING &&
      approval?.type === ApprovalType.ADMIN
  )

  if (isPendingAdminApproval) {
    return { ...defaultStatus, isPendingAdminApproval: true }
  }

  const isPendingSalesManagerApproval = approvals.some(
    (approval) =>
      approval?.status === ApprovalStatusType.PENDING &&
      approval?.type === ApprovalType.SALES_MANAGER
  )

  const isRejected = approvals.some(
    (approval) => approval?.status === ApprovalStatusType.REJECTED
  )

  if (isRejected) {
    return { ...defaultStatus, isRejected: true }
  }

  if (isPendingSalesManagerApproval) {
    return { ...defaultStatus, isPendingSalesManagerApproval: true }
  }

  const isFullyApproved = approvals.every(
    (approval) => approval?.status === ApprovalStatusType.APPROVED
  )

  if (isFullyApproved) {
    return { ...defaultStatus, isFullyApproved: true }
  }

  return defaultStatus
}
