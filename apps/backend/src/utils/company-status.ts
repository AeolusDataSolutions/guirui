import type { CompanyStatus } from "./wholesale"

const TRANSITIONS: Record<CompanyStatus, readonly CompanyStatus[]> = {
  pending: ["approved", "rejected"],
  approved: ["suspended", "rejected"],
  suspended: ["approved", "rejected"],
  rejected: ["approved"],
}

/** Whether a wholesale company may move from one status to another. */
export function canTransition(from: CompanyStatus, to: CompanyStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false
}
