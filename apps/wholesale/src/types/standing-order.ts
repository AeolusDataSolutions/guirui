export type StandingOrderStatus = "active" | "paused" | "canceled"

export type RunStatus =
  | "scheduled"
  | "reminded"
  | "processing"
  | "succeeded"
  | "held"
  | "failed"
  | "skipped"
  | "needs_attention"

export type ToldLine = { variant_id: string; quantity: number; unit: number }

/** One shipment, as the store API shows it to the buyer. Amounts are dollars. */
export type StandingOrderRun = {
  id: string
  ship_on: string
  charge_on: string
  status: RunStatus
  told_amount: number | null
  told_lines: ToldLine[] | null
  reminded_at: string | null
  retry_on: string | null
  /** 2 once the card was declined and a second try is planned. */
  attempt: number
  order_id: string | null
}

export type UpcomingRunSummary = {
  ship_on: string
  charge_on: string
  status: RunStatus
  told_amount: number | null
  retry_on: string | null
}

export type StandingOrderItem = {
  variant_id: string
  quantity: number
  held_amount: number | null
  held_until: string | null
}

export type StandingOrderAddress = Record<string, unknown>

export type StandingOrder = {
  id: string
  status: StandingOrderStatus
  paused_reason: string | null
  cadence_weeks: number
  ship_day: number
  next_ship_on: string | null
  next_charge_on: string | null
  region_id: string
  currency_code: string
  uses_canadian_stripe?: boolean
  shipping_address: StandingOrderAddress
  card: { brand: string | null; last4: string } | null
  source_order_id?: string | null
  items: StandingOrderItem[]
  /** Only on the detail response. */
  runs?: StandingOrderRun[]
  /** Only on the list response: the earliest run that has not ended. */
  upcoming_run?: UpcomingRunSummary | null
}

/** What the estimate route answers. Its total includes tax for the saved address. */
export type StandingOrderEstimate = {
  items: ToldLine[]
  total: number
  tax_included?: boolean
}

/** A variant the buyer may add to a standing order. */
export type CatalogVariant = {
  variant_id: string
  label: string
  sample: boolean
}
