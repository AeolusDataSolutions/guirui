import type { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

export type PartnershipInquiryStatus = "new" | "contacted" | "declined"

export type PartnershipInquiry = {
  id: string
  name: string
  email: string
  organization: string
  partnership_types: string[]
  country: "US" | "CA" | "Other"
  city: string | null
  website_or_social: string | null
  audience_reach: string
  timeline: string | null
  message: string | null
  status: PartnershipInquiryStatus
  created_at: string
}

const PAGE_LIMIT = 200

const inquiryKey = queryKeysFactory<"partnership-inquiry", { status?: PartnershipInquiryStatus }>(
  "partnership-inquiry"
)

export const usePartnershipInquiries = (status?: PartnershipInquiryStatus) =>
  useQuery({
    queryKey: inquiryKey.list({ status }),
    queryFn: () =>
      sdk.client.fetch<{ inquiries: PartnershipInquiry[]; count: number }>(
        "/admin/partnership-inquiries",
        { query: { status, limit: PAGE_LIMIT, offset: 0 } }
      ),
  })

export const useUpdatePartnershipInquiry = () => {
  const queryClient = useQueryClient()
  return useMutation<unknown, FetchError, { id: string; status: PartnershipInquiryStatus }>({
    mutationFn: ({ id, status }) =>
      sdk.client.fetch(`/admin/partnership-inquiries/${id}`, {
        method: "POST",
        body: { status },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inquiryKey.lists() }),
  })
}
