import { useQuery } from "@tanstack/react-query"
import { sdk } from "../../lib/client"

export type AdminOrderSubscription = {
  id: string
  reference: string | null
  status: string | null
  product_title: string | null
  variant_title: string | null
  frequency_interval: string | null
  frequency_value: number | null
  next_renewal_at: string | null
  created_at: string | null
}

export const useOrderSubscriptions = (orderId: string) =>
  useQuery({
    queryKey: ["order-subscriptions", orderId],
    queryFn: () =>
      sdk.client.fetch<{ subscriptions: AdminOrderSubscription[] }>(
        `/admin/orders/${orderId}/subscriptions`
      ),
  })
