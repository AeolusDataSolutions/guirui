import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type {
  AdminApproval,
  AdminCartWithApprovals,
  ApprovalStatusType,
} from "../../../types/approval"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

export type ApprovalCart = Omit<AdminCartWithApprovals, "approval_requests"> & {
  approvals: AdminApproval[]
}

type ApprovalsResponse = {
  carts_with_approvals: ApprovalCart[]
  count: number
}

type ApprovalListQuery = {
  limit: number
  offset: number
  order?: string
  status?: unknown
}

const approvalQueryKey = queryKeysFactory<"approval", ApprovalListQuery>(
  "approval",
)

export const useApprovals = (query: ApprovalListQuery) =>
  useQuery({
    queryKey: approvalQueryKey.list(query),
    queryFn: () =>
      sdk.client.fetch<ApprovalsResponse>("/admin/approvals", { query }),
  })

export const useUpdateApproval = (approvalId?: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (status: ApprovalStatusType) =>
      sdk.client.fetch<{ approval: AdminApproval }>(
        `/admin/approvals/${approvalId}`,
        {
          body: { status },
          method: "POST",
        },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: approvalQueryKey.lists() }),
  })
}
