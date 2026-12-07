import type { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type {
  AdminCompaniesResponse,
  AdminCompanyResponse,
} from "../../../types"
import type { CompanyStatus } from "../../../utils/wholesale"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

type CompanyListQuery = {
  status?: CompanyStatus
  limit: number
  offset: number
}

export type CompanyUpdate = {
  name?: string
  email?: string
  currency_code?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  zip?: string
  country?: string
  logo_url?: string | null
}

type ApprovalInput = {
  tax_exempt?: boolean
  notes?: string
}

type CompanyDeletion = {
  id: string
  object: "company"
  deleted: boolean
}

type CompanyReview =
  | {
      action: "approve"
      body: ApprovalInput
    }
  | {
      action: "reject" | "suspend"
      body: { reason?: string }
    }
  | {
      action: "reinstate"
      body: Record<string, never>
    }

const companyQueryKey = queryKeysFactory<"company", CompanyListQuery>("company")

export const useCompanies = (query: CompanyListQuery) =>
  useQuery({
    queryKey: companyQueryKey.list(query),
    queryFn: () =>
      sdk.client.fetch<AdminCompaniesResponse>("/admin/companies", {
        query: {
          ...query,
          fields:
            "id,name,logo_url,phone,email,address,city,state,zip,country,currency_code,status,inquiry_types,tax_exempt,employees.id",
        },
      }),
  })

export const useCompany = (companyId: string) =>
  useQuery({
    queryKey: companyQueryKey.detail(companyId),
    queryFn: () =>
      sdk.client.fetch<AdminCompanyResponse>(`/admin/companies/${companyId}`, {
        query: {
          fields:
            "+employees.customer.id,+employees.customer.first_name,+employees.customer.last_name,+employees.customer.email",
        },
      }),
  })

function useRefreshCompany(companyId: string) {
  const queryClient = useQueryClient()

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: companyQueryKey.lists() }),
      queryClient.invalidateQueries({
        queryKey: companyQueryKey.detail(companyId),
      }),
    ])
}

export const useUpdateCompany = (companyId: string) => {
  const refreshCompany = useRefreshCompany(companyId)

  return useMutation<AdminCompanyResponse, FetchError, CompanyUpdate>({
    mutationFn: (body) =>
      sdk.client.fetch(`/admin/companies/${companyId}`, {
        method: "POST",
        body,
      }),
    onSuccess: refreshCompany,
  })
}

export const useReviewCompany = (companyId: string) => {
  const refreshCompany = useRefreshCompany(companyId)

  return useMutation<AdminCompanyResponse, FetchError, CompanyReview>({
    scope: { id: `company-review-${companyId}` },
    mutationFn: ({ action, body }) =>
      sdk.client.fetch(`/admin/companies/${companyId}/${action}`, {
        method: "POST",
        body,
      }),
    onSuccess: refreshCompany,
  })
}

export const useDeleteCompany = (companyId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      sdk.client.fetch<CompanyDeletion>(
        `/admin/companies/${companyId}`,
        { method: "DELETE" },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: companyQueryKey.lists() }),
  })
}
