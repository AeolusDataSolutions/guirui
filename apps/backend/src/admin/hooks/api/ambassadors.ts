import type { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

export type AmbassadorStatus = "active" | "ended"
export type ApplicationStatus = "new" | "invited" | "declined"

export type Ambassador = {
  id: string
  name: string
  email: string
  country: "US" | "CA"
  code: string
  promotion_id: string
  promotion_status: string | null
  payout_email: string | null
  payout_to: string
  status: AmbassadorStatus
  notes: string | null
  created_at: string | null
  updated_at: string | null
}

export type AmbassadorApplication = {
  id: string
  name: string
  email: string
  country: "US" | "CA"
  where_you_share: string | null
  message: string | null
  status: ApplicationStatus
  created_at: string
}

export type CreateAmbassadorInput = {
  name: string
  email: string
  country: "US" | "CA"
  code: string
  payout_email?: string
  notes?: string
}

export type UpdateAmbassadorInput = {
  notes?: string | null
  payout_email?: string | null
  status?: AmbassadorStatus
}

export type RecordPayoutInput = {
  period: string
  amount: number
  currency_code: string
  reference?: string
}

export type ReportEligibleOrder = {
  order_id: string
  display_id: number | null
  created_at: string
  delivered_at: string
  delivered_at_source: "fulfillment" | "estimated_from_shipped_at"
  return_window_closes_at: string
  currency_code: string
  net: number
  refunded: number
  commission: number
  eligible_in_period: boolean
}

export type ReportPendingOrder = {
  order_id: string
  display_id: number | null
  created_at: string
  delivered_at: string | null
  delivered_at_source: "fulfillment" | "estimated_from_shipped_at" | null
  return_window_closes_at: string | null
  reason: "not_shipped" | "in_return_window"
  currency_code: string
  net: number
  refunded: number
  projected_commission: number
}

export type ReportCurrency = {
  currency_code: string
  eligible_orders: ReportEligibleOrder[]
  pending_orders: ReportPendingOrder[]
  commission_in_period: number
  lifetime_commission: number
  total_paid: number
  balance: number
  threshold: number
  meets_threshold: boolean
  payout_due: number
}

export type ReportAmbassador = {
  ambassador: {
    id: string
    name: string
    email: string
    country: "US" | "CA"
    code: string
    status: AmbassadorStatus
  }
  payout_method: "paypal" | "interac_etransfer"
  payout_to: string
  currencies: ReportCurrency[]
  excluded: { wholesale: number; canceled: number; own_email: number }
}

export type AmbassadorReport = {
  period: string
  period_start: string
  cutoff: string
  as_of: string | null
  ambassadors: ReportAmbassador[]
}

const PAGE_LIMIT = 200

const key = queryKeysFactory<"ambassador", { status?: AmbassadorStatus }>("ambassador")
const applicationKey = queryKeysFactory<"ambassador-application", { status?: ApplicationStatus }>(
  "ambassador-application"
)
const reportKey = queryKeysFactory<"ambassador-report", { period: string }>("ambassador-report")

export const useAmbassadors = (status?: AmbassadorStatus) =>
  useQuery({
    queryKey: key.list({ status }),
    queryFn: () =>
      sdk.client.fetch<{ ambassadors: Ambassador[]; count: number }>("/admin/ambassadors", {
        query: { status, limit: PAGE_LIMIT, offset: 0 },
      }),
  })

export const useCreateAmbassador = () => {
  const queryClient = useQueryClient()
  return useMutation<{ ambassador: Ambassador }, FetchError, CreateAmbassadorInput>({
    mutationFn: (body) => sdk.client.fetch("/admin/ambassadors", { method: "POST", body }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key.lists() }),
        queryClient.invalidateQueries({ queryKey: reportKey.all }),
      ]),
  })
}

export const useUpdateAmbassador = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation<{ ambassador: Ambassador }, FetchError, UpdateAmbassadorInput>({
    mutationFn: (body) => sdk.client.fetch(`/admin/ambassadors/${id}`, { method: "POST", body }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key.lists() }),
        queryClient.invalidateQueries({ queryKey: reportKey.all }),
      ]),
  })
}

export const useApplications = (status?: ApplicationStatus) =>
  useQuery({
    queryKey: applicationKey.list({ status }),
    queryFn: () =>
      sdk.client.fetch<{ applications: AmbassadorApplication[]; count: number }>(
        "/admin/ambassador-applications",
        { query: { status, limit: PAGE_LIMIT, offset: 0 } }
      ),
  })

export const useUpdateApplication = () => {
  const queryClient = useQueryClient()
  return useMutation<unknown, FetchError, { id: string; status: ApplicationStatus; notify?: boolean }>({
    mutationFn: ({ id, status, notify }) =>
      sdk.client.fetch(`/admin/ambassador-applications/${id}`, {
        method: "POST",
        body: notify !== undefined ? { status, notify } : { status },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicationKey.lists() }),
  })
}

export const useAmbassadorReport = (period: string, enabled: boolean) =>
  useQuery({
    queryKey: reportKey.list({ period }),
    enabled,
    queryFn: () =>
      sdk.client.fetch<{ report: AmbassadorReport }>("/admin/ambassadors/report", {
        query: { period },
      }),
  })

export const useRecordPayout = (ambassadorId: string) => {
  const queryClient = useQueryClient()
  return useMutation<unknown, FetchError, RecordPayoutInput>({
    mutationFn: (body) =>
      sdk.client.fetch(`/admin/ambassadors/${ambassadorId}/payouts`, { method: "POST", body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reportKey.all }),
  })
}

/** Downloads the report CSV with the admin session cookie. */
export async function downloadReportCsv(period: string): Promise<void> {
  const response = await fetch(
    `/admin/ambassadors/report.csv?period=${encodeURIComponent(period)}`,
    { credentials: "include" }
  )
  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}`)
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement("a")
  link.href = url
  link.download = `ambassador-report-${period}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
