import type { CompanyStatus, InquiryType } from "../../utils/wholesale"

export type ReviewAction = "approve" | "reject" | "suspend" | "reinstate"

const reviewActions: Record<CompanyStatus, readonly ReviewAction[]> = {
  pending: ["approve", "reject"],
  approved: ["suspend", "reject"],
  suspended: ["reinstate", "reject"],
  rejected: ["approve"],
}

const badgeColors = {
  pending: "orange",
  approved: "green",
  rejected: "red",
  suspended: "grey",
} as const satisfies Record<CompanyStatus, string>

export function availableActions(status: CompanyStatus): ReviewAction[] {
  return [...reviewActions[status]]
}

export function statusBadgeColor(
  status: CompanyStatus,
): "orange" | "green" | "red" | "grey" {
  return badgeColors[status]
}

const inquiryTypeLabels: Record<InquiryType, string> = {
  wholesale: "Wholesale",
  white_label: "White label",
}

export function formatInquiryTypes(
  types?: readonly string[] | null,
): string | undefined {
  if (!types?.length) return undefined
  const labels = types
    .map((type) => inquiryTypeLabels[type as InquiryType])
    .filter((label): label is string => Boolean(label))
  return labels.length ? labels.join(", ") : undefined
}
