import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../modules/ambassador"
import type AmbassadorModuleService from "../modules/ambassador/service"
import {
  buildReport,
  resolveWindow,
  type Report,
  type ReportAmbassador,
  type ReportOrder,
  type ReportPayout,
} from "../modules/ambassador/utils/report"
import { isWholesaleChannel } from "./wholesale"

const PAGE_SIZE = 200

type Num = number | string | { value?: unknown; numeric_?: unknown } | null | undefined

/** Medusa hands money back as numbers, numeric strings or BigNumber-like objects. */
export function toNumber(value: Num): number {
  if (value === null || value === undefined) {
    return 0
  }
  if (typeof value === "object") {
    return toNumber((value.numeric_ ?? value.value) as Num)
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

type RawOrder = {
  id: string
  display_id?: number | null
  email?: string | null
  created_at?: string | Date | null
  canceled_at?: string | Date | null
  status?: string | null
  currency_code: string
  total?: Num
  tax_total?: Num
  sales_channel?: { metadata?: Record<string, unknown> | null } | null
  fulfillments?: ({
    shipped_at?: string | Date | null
    delivered_at?: string | Date | null
    canceled_at?: string | Date | null
  } | null)[] | null
  items?: ({
    quantity?: Num
    subtotal?: Num
    discount_total?: Num
    detail?: { return_requested_quantity?: Num; return_received_quantity?: Num } | null
    adjustments?: ({ code?: string | null; promotion_id?: string | null } | null)[] | null
  } | null)[] | null
  payment_collections?: ({
    payments?: ({ refunds?: ({ amount?: Num } | null)[] | null } | null)[] | null
  } | null)[] | null
}

export const REPORT_ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "created_at",
  "canceled_at",
  "status",
  "currency_code",
  "total",
  "tax_total",
  "sales_channel.metadata",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "items.quantity",
  "items.subtotal",
  "items.discount_total",
  "items.detail.return_requested_quantity",
  "items.detail.return_received_quantity",
  "items.adjustments.code",
  "items.adjustments.promotion_id",
  "payment_collections.payments.refunds.amount",
]

/** Flattens a Medusa order into the plain shape the report calculation reads. */
export function toReportOrder(raw: RawOrder): ReportOrder {
  const items = (raw.items ?? []).filter((item): item is NonNullable<typeof item> => Boolean(item))
  const adjustments = items.flatMap((item) =>
    (item.adjustments ?? []).filter((adjustment): adjustment is NonNullable<typeof adjustment> =>
      Boolean(adjustment)
    )
  )
  const refunds = (raw.payment_collections ?? []).flatMap((collection) =>
    (collection?.payments ?? []).flatMap((payment) => payment?.refunds ?? [])
  )

  return {
    id: raw.id,
    display_id: raw.display_id ?? null,
    email: raw.email ?? null,
    created_at: raw.created_at,
    canceled_at: raw.canceled_at,
    status: raw.status,
    currency_code: raw.currency_code,
    is_wholesale: isWholesaleChannel(raw.sales_channel),
    adjustment_codes: adjustments.flatMap((a) => (a.code ? [a.code] : [])),
    adjustment_promotion_ids: adjustments.flatMap((a) => (a.promotion_id ? [a.promotion_id] : [])),
    fulfillments: (raw.fulfillments ?? []).flatMap((f) => (f ? [f] : [])),
    items: items.map((item) => ({
      quantity: toNumber(item.quantity),
      subtotal: toNumber(item.subtotal),
      discount_total: toNumber(item.discount_total),
      returned_quantity:
        toNumber(item.detail?.return_requested_quantity) +
        toNumber(item.detail?.return_received_quantity),
    })),
    refunded_total: refunds.reduce((sum, refund) => sum + toNumber(refund?.amount), 0),
    total: toNumber(raw.total),
    tax_total: toNumber(raw.tax_total),
  }
}

/** Reads the ambassadors, their orders and payouts, and runs the calculation. */
export async function loadAmbassadorReport(
  container: MedusaContainer,
  params: { period?: string; as_of?: string },
  now: Date = new Date()
): Promise<Report> {
  const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const window = resolveWindow(params, now)

  const ambassadors = await service.listAmbassadors({}, { order: { name: "ASC" } })
  const payouts = await service.listAmbassadorPayouts({})

  const codes = ambassadors.map((ambassador) => ambassador.code)
  const orders: ReportOrder[] = []
  if (codes.length) {
    for (let skip = 0; ; skip += PAGE_SIZE) {
      const { data } = await query.graph({
        entity: "order",
        fields: REPORT_ORDER_FIELDS,
        filters: { items: { adjustments: { code: codes } } },
        pagination: { skip, take: PAGE_SIZE, order: { created_at: "ASC" } },
      })
      orders.push(...(data as unknown as RawOrder[]).map(toReportOrder))
      if (data.length < PAGE_SIZE) {
        break
      }
    }
  }

  return buildReport({
    ambassadors: ambassadors.map(
      (ambassador): ReportAmbassador => ({
        id: ambassador.id,
        name: ambassador.name,
        email: ambassador.email,
        country: ambassador.country,
        code: ambassador.code,
        promotion_id: ambassador.promotion_id,
        payout_email: ambassador.payout_email ?? null,
        status: ambassador.status,
      })
    ),
    orders,
    payouts: payouts.map(
      (payout): ReportPayout => ({
        ambassador_id: payout.ambassador_id,
        period: payout.period,
        amount: toNumber(payout.amount as Num),
        currency_code: payout.currency_code,
      })
    ),
    window,
  })
}
