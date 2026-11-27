import type { CompanyStatus } from "../../utils/wholesale"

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
