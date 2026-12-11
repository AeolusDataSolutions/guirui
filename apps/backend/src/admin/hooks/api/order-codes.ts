import { useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/client"

export type OrderCodeLookup = { order_code: string; order_id: string; display_id: number }

export const useOrderCode = (orderId: string) =>
  useQuery({
    queryKey: ["order-codes", "by-order", orderId],
    queryFn: () =>
      sdk.client.fetch<{ order_code: string | null }>(`/admin/order-codes/by-order/${orderId}`),
  })

export const lookupOrderCode = (code: string) =>
  sdk.client.fetch<OrderCodeLookup>(`/admin/order-codes/${encodeURIComponent(code.trim())}`)
