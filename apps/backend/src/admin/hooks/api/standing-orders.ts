import type { FetchError } from "@medusajs/js-sdk"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryKeysFactory } from "../../lib/query-key-factory"

export type StandingOrderStatus = "active" | "paused" | "canceled"

export type StandingOrderRun = {
  id: string
  ship_on: string
  charge_on: string
  status: string
  told_amount: number | null
  told_lines: { variant_id: string; quantity: number; unit: number }[] | null
  reminded_at: string | null
  retry_on: string | null
  attempt: number
  payment_intent_id: string | null
  refunded_at: string | null
  order_id: string | null
  last_error: string | null
  retryable: boolean
}

export type StandingOrderSummary = {
  id: string
  status: StandingOrderStatus
  paused_reason: string | null
  cadence_weeks: number
  ship_day: number
  next_ship_on: string | null
  currency_code: string
  card: { brand: string | null; last4: string } | null
  company: { id: string; name: string | null; status: string | null }
  customer: { id: string; email: string | null }
  can: { pause: boolean; resume: boolean; cancel: boolean }
  last_run?: { id: string; ship_on: string; status: string } | null
}

export type StandingOrderDetail = StandingOrderSummary & {
  source_order_id: string
  shipping_address: Record<string, string | null>
  items: {
    variant_id: string
    quantity: number
    held_amount: number | null
    held_until: string | null
    product_title: string | null
    variant_title: string | null
    sku: string | null
  }[]
  runs: StandingOrderRun[]
}

type ListQuery = { status?: StandingOrderStatus; q?: string; limit: number; offset: number }
type ListResponse = { standing_orders: StandingOrderSummary[]; count: number }
type DetailResponse = { standing_order: StandingOrderDetail }
export type OrderStandingOrder = {
  started: { id: string; status: StandingOrderStatus } | null
  placed_by: { standing_order_id: string; run_id: string; ship_on: string } | null
}

export type StandingOrderAction = "pause" | "resume" | "cancel"

const key = queryKeysFactory<"standing-order", ListQuery>("standing-order")

export const useStandingOrders = (query: ListQuery) =>
  useQuery({
    queryKey: key.list(query),
    queryFn: () => sdk.client.fetch<ListResponse>("/admin/standing-orders", { query }),
  })

export const useStandingOrder = (id: string) =>
  useQuery({
    queryKey: key.detail(id),
    queryFn: () => sdk.client.fetch<DetailResponse>(`/admin/standing-orders/${id}`),
  })

export const useOrderStandingOrder = (orderId: string) =>
  useQuery({
    queryKey: [...key.all, "by-order", orderId],
    queryFn: () => sdk.client.fetch<OrderStandingOrder>(`/admin/standing-orders/by-order/${orderId}`),
  })

function useRefresh(id: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: key.lists() }),
      queryClient.invalidateQueries({ queryKey: key.detail(id) }),
    ])
}

export const useStandingOrderAction = (id: string) => {
  const refresh = useRefresh(id)
  return useMutation<DetailResponse, FetchError, StandingOrderAction>({
    scope: { id: `standing-order-${id}` },
    mutationFn: (action) =>
      sdk.client.fetch(`/admin/standing-orders/${id}/${action}`, { method: "POST", body: {} }),
    onSuccess: refresh,
  })
}

export const useRetryRun = (id: string) => {
  const refresh = useRefresh(id)
  return useMutation<DetailResponse, FetchError, string>({
    scope: { id: `standing-order-${id}` },
    mutationFn: (runId) =>
      sdk.client.fetch(`/admin/standing-orders/runs/${runId}/retry`, { method: "POST", body: {} }),
    onSuccess: refresh,
  })
}
