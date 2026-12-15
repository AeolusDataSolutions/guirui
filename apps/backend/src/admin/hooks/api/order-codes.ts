import { useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/client"

export type OrderCodeLookup = { order_code: string; order_id: string; display_id: number }

export type RecentOrderCode = {
  order_id: string
  display_id: number | null
  order_code: string | null
  email: string | null
  created_at: string | null
}

export const useOrderCode = (orderId: string) =>
  useQuery({
    queryKey: ["order-codes", "by-order", orderId],
    queryFn: () =>
      sdk.client.fetch<{ order_code: string | null }>(`/admin/order-codes/by-order/${orderId}`),
  })

export const useRecentOrderCodes = (limit = 20) =>
  useQuery({
    queryKey: ["order-codes", "recent", limit],
    queryFn: () =>
      sdk.client.fetch<{ order_codes: RecentOrderCode[] }>(`/admin/order-codes?limit=${limit}`),
  })

export const lookupOrderCode = (code: string) =>
  sdk.client.fetch<OrderCodeLookup>(`/admin/order-codes/${encodeURIComponent(code.trim())}`)
