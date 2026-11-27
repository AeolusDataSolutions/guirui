import type { HttpTypes } from "@medusajs/framework/types"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type {
  AdminCreateQuoteMessage,
  AdminQuoteResponse,
  AdminQuotesResponse,
  QuoteFilterParams,
} from "../../../types"
import { queryKeysFactory } from "../../lib/query-key-factory"
import { sdk } from "../../lib/client"
import { orderPreviewQueryKey } from "./order-preview"

const quoteQueryKey = queryKeysFactory<"quote", QuoteFilterParams>("quote")
const quoteDetailFields =
  "+draft_order_id,+customer.employee.company.id,+customer.employee.company.name"

// Both order-edit validators accept a price override in Medusa 2.23.1.
type QuoteItemUpdate = HttpTypes.AdminUpdateOrderEditItem & {
  unit_price?: number
}

export const useQuotes = (query: QuoteFilterParams) => {
  const { data, ...rest } = useQuery({
    queryKey: quoteQueryKey.list(query),
    queryFn: () =>
      sdk.client.fetch<AdminQuotesResponse>("/admin/quotes", { query }),
  })

  return { ...data, ...rest }
}

export const useQuote = (id: string) => {
  const { data, ...rest } = useQuery({
    queryKey: quoteQueryKey.detail(id),
    queryFn: () =>
      sdk.client.fetch<AdminQuoteResponse>(`/admin/quotes/${id}`, {
        query: { fields: quoteDetailFields },
      }),
  })

  return { ...data, ...rest }
}

const useRefreshOrderPreview = (orderId: string) => {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({
      queryKey: orderPreviewQueryKey.detail(orderId),
    })
}

export const useAddItemsToQuote = (orderId: string) => {
  const refreshPreview = useRefreshOrderPreview(orderId)
  return useMutation({
    mutationFn: (body: HttpTypes.AdminAddOrderEditItems) =>
      sdk.admin.orderEdit.addItems(orderId, body),
    onSuccess: refreshPreview,
  })
}

export const useUpdateQuoteItem = (orderId: string) => {
  const refreshPreview = useRefreshOrderPreview(orderId)
  return useMutation({
    mutationFn: ({ itemId, ...body }: QuoteItemUpdate & { itemId: string }) =>
      sdk.admin.orderEdit.updateOriginalItem(orderId, itemId, body),
    onSuccess: refreshPreview,
  })
}

export const useRemoveQuoteItem = (orderId: string) => {
  const refreshPreview = useRefreshOrderPreview(orderId)
  return useMutation({
    mutationFn: (actionId: string) =>
      sdk.admin.orderEdit.removeAddedItem(orderId, actionId),
    onSuccess: refreshPreview,
  })
}

export const useUpdateAddedQuoteItem = (orderId: string) => {
  const refreshPreview = useRefreshOrderPreview(orderId)
  return useMutation({
    mutationFn: ({
      actionId,
      ...body
    }: QuoteItemUpdate & { actionId: string }) =>
      sdk.admin.orderEdit.updateAddedItem(orderId, actionId, body),
    onSuccess: refreshPreview,
  })
}

export const useConfirmQuote = (orderId: string) => {
  const refreshPreview = useRefreshOrderPreview(orderId)
  return useMutation({
    mutationFn: () => sdk.admin.orderEdit.request(orderId),
    onSuccess: refreshPreview,
  })
}

const useQuoteDecision = (id: string, action: "send" | "reject") => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      sdk.client.fetch<AdminQuoteResponse>(`/admin/quotes/${id}/${action}`, {
        method: "POST",
        body: {},
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: quoteQueryKey.detail(id) }),
        queryClient.invalidateQueries({ queryKey: quoteQueryKey.lists() }),
        queryClient.invalidateQueries({
          queryKey: orderPreviewQueryKey.details(),
        }),
      ]),
  })
}

export const useSendQuote = (id: string) => useQuoteDecision(id, "send")

export const useRejectQuote = (id: string) => useQuoteDecision(id, "reject")

export const useCreateQuoteMessage = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: AdminCreateQuoteMessage) =>
      sdk.client.fetch<AdminQuoteResponse>(`/admin/quotes/${id}/messages`, {
        method: "POST",
        body,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: quoteQueryKey.detail(id) }),
  })
}
