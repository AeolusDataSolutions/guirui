import {
  buildReport,
  commissionFor,
  deliveryOf,
  netValue,
  resolveWindow,
  type ReportAmbassador,
  type ReportOrder,
  type ReportPayout,
} from "../utils/report"

const meiqi: ReportAmbassador = {
  id: "amb_1",
  name: "Mei Qi",
  email: "meiqi@example.com",
  country: "US",
  code: "MEIQI15",
  promotion_id: "promo_1",
  payout_email: null,
  status: "active",
}

const jordan: ReportAmbassador = {
  id: "amb_2",
  name: "Jordan",
  email: "jordan@example.ca",
  country: "CA",
  code: "JORDAN15",
  promotion_id: "promo_2",
  payout_email: "pay@example.ca",
  status: "active",
}

let counter = 0

/** A shipped, delivered 100 USD order using MEIQI15, for a friend. */
function order(overrides: Partial<ReportOrder> = {}): ReportOrder {
  counter += 1
  return {
    id: `order_${counter}`,
    display_id: counter,
    email: "friend@example.com",
    created_at: "2026-10-01T12:00:00Z",
    canceled_at: null,
    status: "completed",
    currency_code: "usd",
    is_wholesale: false,
    adjustment_codes: ["MEIQI15"],
    adjustment_promotion_ids: ["promo_1"],
    fulfillments: [{ shipped_at: "2026-10-03T00:00:00Z", delivered_at: "2026-10-06T00:00:00Z" }],
    items: [{ quantity: 2, subtotal: 100, discount_total: 15, returned_quantity: 0 }],
    refunded_total: 0,
    total: 95 + 6,
    tax_total: 6,
    ...overrides,
  }
}

const window = (input: { period?: string; as_of?: string }, now?: Date) =>
  resolveWindow(input, now)

function usd(report: ReturnType<typeof buildReport>, id = "amb_1") {
  const entry = report.ambassadors.find((a) => a.ambassador.id === id)!
  return entry.currencies.find((c) => c.currency_code === "usd")!
}

describe("resolveWindow", () => {
  it("covers the whole month for a period", () => {
    const w = window({ period: "2026-11" })
    expect(w.period).toBe("2026-11")
    expect(w.period_start.toISOString()).toBe("2026-11-01T00:00:00.000Z")
    expect(w.cutoff.toISOString()).toBe("2026-12-01T00:00:00.000Z")
    expect(w.as_of).toBeNull()
  })

  it("rolls December into the next year", () => {
    expect(window({ period: "2026-12" }).cutoff.toISOString()).toBe("2027-01-01T00:00:00.000Z")
  })

  it("ends an as_of date at the end of that day, inside its month", () => {
    const w = window({ as_of: "2026-12-03" })
    expect(w.period).toBe("2026-12")
    expect(w.period_start.toISOString()).toBe("2026-12-01T00:00:00.000Z")
    expect(w.cutoff.toISOString()).toBe("2026-12-04T00:00:00.000Z")
    expect(w.as_of).toBe("2026-12-03")
  })

  it("defaults to today in UTC", () => {
    const w = window({}, new Date("2026-12-03T23:30:00Z"))
    expect(w.as_of).toBe("2026-12-03")
    expect(w.cutoff.toISOString()).toBe("2026-12-04T00:00:00.000Z")
  })

  it("rejects malformed input", () => {
    expect(() => window({ period: "2026-13" })).toThrow()
    expect(() => window({ as_of: "2026-02-31x" })).toThrow()
  })
})

describe("deliveryOf", () => {
  it("prefers delivered_at", () => {
    expect(
      deliveryOf([{ shipped_at: "2026-10-01T00:00:00Z", delivered_at: "2026-10-04T00:00:00Z" }])
    ).toEqual({ delivered_at: new Date("2026-10-04T00:00:00Z"), source: "fulfillment" })
  })

  it("falls back to shipped_at plus the transit allowance", () => {
    expect(deliveryOf([{ shipped_at: "2026-10-01T00:00:00Z" }])).toEqual({
      delivered_at: new Date("2026-10-11T00:00:00Z"),
      source: "estimated_from_shipped_at",
    })
  })

  it("uses the last parcel and skips canceled fulfillments", () => {
    const result = deliveryOf([
      { delivered_at: "2026-10-04T00:00:00Z" },
      { delivered_at: "2026-10-09T00:00:00Z" },
      { delivered_at: "2026-11-30T00:00:00Z", canceled_at: "2026-11-01T00:00:00Z" },
    ])
    expect(result?.delivered_at.toISOString()).toBe("2026-10-09T00:00:00.000Z")
  })

  it("is null when nothing shipped", () => {
    expect(deliveryOf([])).toBeNull()
    expect(deliveryOf([{ shipped_at: null, delivered_at: null }])).toBeNull()
  })
})

describe("netValue and commission", () => {
  it("is the product subtotal after the discount, without shipping or tax", () => {
    expect(netValue(order())).toEqual({ net: 85, refunded: 0 })
    expect(commissionFor(85)).toBe(12.75)
  })

  it("rounds commission to the cent", () => {
    expect(commissionFor(33.33)).toBe(5)
    expect(commissionFor(10.05)).toBe(1.51)
  })

  it("takes returned units off at the price paid for them", () => {
    const partly = order({
      items: [
        { quantity: 2, subtotal: 100, discount_total: 15, returned_quantity: 1 },
        { quantity: 1, subtotal: 40, discount_total: 6, returned_quantity: 0 },
      ],
    })
    // 85 + 34 = 119 gross; one of two units of the first line (42.5) is back.
    expect(netValue(partly)).toEqual({ net: 76.5, refunded: 42.5 })
  })

  it("takes a refund off with its tax share removed", () => {
    // Refund of 53.04 on a 106 total with 6 tax: 53.04 * 100/106 = 50.04.
    const refunded = order({ refunded_total: 53, total: 106, tax_total: 6 })
    expect(netValue(refunded)).toEqual({ net: 35, refunded: 50 })
  })

  it("does not count a returned item twice when its refund is on the payment", () => {
    const both = order({
      items: [{ quantity: 2, subtotal: 100, discount_total: 15, returned_quantity: 1 }],
      refunded_total: 45.05,
      total: 101,
      tax_total: 6,
    })
    // Refund minus tax share is 42.4, below the returned value of 42.5.
    expect(netValue(both)).toEqual({ net: 42.5, refunded: 42.5 })
  })

  it("never goes below zero", () => {
    const all = order({ refunded_total: 500, total: 101, tax_total: 6 })
    expect(netValue(all)).toEqual({ net: 0, refunded: 85 })
  })
})

describe("buildReport eligibility", () => {
  const base = { ambassadors: [meiqi], payouts: [] as ReportPayout[] }

  it("makes an order eligible once its 30-day window has closed", () => {
    // Delivered 6 Oct, closes 5 Nov.
    const report = buildReport({ ...base, orders: [order()], window: window({ period: "2026-11" }) })
    const row = usd(report)
    expect(row.eligible_orders).toHaveLength(1)
    expect(row.eligible_orders[0]).toMatchObject({
      delivered_at: "2026-10-06T00:00:00.000Z",
      delivered_at_source: "fulfillment",
      return_window_closes_at: "2026-11-05T00:00:00.000Z",
      currency_code: "usd",
      net: 85,
      refunded: 0,
      commission: 12.75,
      eligible_in_period: true,
    })
    expect(row.commission_in_period).toBe(12.75)
    expect(row.pending_orders).toEqual([])
  })

  it("matches the terms: delivered 10 March is counted after 9 April", () => {
    const march = order({
      created_at: "2026-03-05T00:00:00Z",
      fulfillments: [{ delivered_at: "2026-03-10T12:00:00Z" }],
    })
    const early = buildReport({ ...base, orders: [march], window: window({ as_of: "2026-04-08" }) })
    expect(usd(early).eligible_orders).toHaveLength(0)
    expect(usd(early).pending_orders[0].reason).toBe("in_return_window")
    const later = buildReport({ ...base, orders: [march], window: window({ as_of: "2026-04-09" }) })
    expect(usd(later).eligible_orders).toHaveLength(1)
  })

  it("keeps an order in the pending list while the window is open", () => {
    const open = order({
      created_at: "2026-11-05T00:00:00Z",
      fulfillments: [{ delivered_at: "2026-11-10T00:00:00Z" }],
    })
    const row = usd(buildReport({ ...base, orders: [open], window: window({ period: "2026-11" }) }))
    expect(row.eligible_orders).toEqual([])
    expect(row.pending_orders).toHaveLength(1)
    expect(row.pending_orders[0]).toMatchObject({
      reason: "in_return_window",
      return_window_closes_at: "2026-12-10T00:00:00.000Z",
      projected_commission: 12.75,
    })
    expect(row.lifetime_commission).toBe(0)
  })

  it("lists an order nobody shipped yet as pending, not shipped", () => {
    const unshipped = order({ fulfillments: [] })
    const row = usd(buildReport({ ...base, orders: [unshipped], window: window({ period: "2027-03" }) }))
    expect(row.pending_orders[0]).toMatchObject({
      reason: "not_shipped",
      delivered_at: null,
      return_window_closes_at: null,
    })
    expect(row.lifetime_commission).toBe(0)
  })

  it("flags an estimated delivery date", () => {
    const shippedOnly = order({ fulfillments: [{ shipped_at: "2026-10-01T00:00:00Z" }] })
    const row = usd(buildReport({ ...base, orders: [shippedOnly], window: window({ period: "2026-12" }) }))
    expect(row.eligible_orders[0]).toMatchObject({
      delivered_at: "2026-10-11T00:00:00.000Z",
      delivered_at_source: "estimated_from_shipped_at",
      return_window_closes_at: "2026-11-10T00:00:00.000Z",
    })
  })

  it("separates commission that became eligible this period from earlier", () => {
    const earlier = order({ fulfillments: [{ delivered_at: "2026-08-01T00:00:00Z" }] }) // closes 31 Aug
    const thisMonth = order()
    const row = usd(
      buildReport({ ...base, orders: [earlier, thisMonth], window: window({ period: "2026-11" }) })
    )
    expect(row.eligible_orders.map((o) => o.eligible_in_period)).toEqual([false, true])
    expect(row.commission_in_period).toBe(12.75)
    expect(row.lifetime_commission).toBe(25.5)
  })

  it("ignores orders placed after the cutoff", () => {
    const future = order({ created_at: "2026-12-15T00:00:00Z" })
    const row = usd(buildReport({ ...base, orders: [future], window: window({ period: "2026-11" }) }))
    expect(row.pending_orders).toEqual([])
    expect(row.eligible_orders).toEqual([])
  })
})

describe("buildReport exclusions and attribution", () => {
  const base = { ambassadors: [meiqi], payouts: [] as ReportPayout[], window: window({ period: "2026-11" }) }

  it("excludes the ambassador's own orders, ignoring case and spaces", () => {
    const own = order({ email: " MeiQi@Example.com " })
    const report = buildReport({ ...base, orders: [own, order()] })
    expect(usd(report).eligible_orders).toHaveLength(1)
    expect(report.ambassadors[0].excluded.own_email).toBe(1)
  })

  it("excludes canceled orders", () => {
    const byDate = order({ canceled_at: "2026-10-02T00:00:00Z" })
    const byStatus = order({ status: "canceled" })
    const report = buildReport({ ...base, orders: [byDate, byStatus, order()] })
    expect(usd(report).eligible_orders).toHaveLength(1)
    expect(report.ambassadors[0].excluded.canceled).toBe(2)
  })

  it("excludes wholesale orders", () => {
    const report = buildReport({ ...base, orders: [order({ is_wholesale: true }), order()] })
    expect(usd(report).eligible_orders).toHaveLength(1)
    expect(report.ambassadors[0].excluded.wholesale).toBe(1)
  })

  it("attributes by code or by promotion id, and not otherwise", () => {
    const byCode = order({ adjustment_promotion_ids: [] })
    const byPromotion = order({ adjustment_codes: ["meiqi15"], adjustment_promotion_ids: ["promo_1"] })
    const other = order({ adjustment_codes: ["MATCHA20"], adjustment_promotion_ids: ["promo_9"] })
    const report = buildReport({ ...base, orders: [byCode, byPromotion, other] })
    expect(usd(report).eligible_orders.map((o) => o.order_id)).toEqual([byCode.id, byPromotion.id])
  })

  it("counts an order for the right ambassador only", () => {
    const theirs = order({ adjustment_codes: ["JORDAN15"], adjustment_promotion_ids: ["promo_2"], currency_code: "cad" })
    const report = buildReport({ ...base, ambassadors: [meiqi, jordan], orders: [theirs, order()] })
    expect(usd(report, "amb_1").eligible_orders).toHaveLength(1)
    const cad = report.ambassadors
      .find((a) => a.ambassador.id === "amb_2")!
      .currencies.find((c) => c.currency_code === "cad")!
    expect(cad.eligible_orders).toHaveLength(1)
  })

  it("still reports an ended ambassador", () => {
    const report = buildReport({ ...base, ambassadors: [{ ...meiqi, status: "ended" }], orders: [order()] })
    expect(report.ambassadors[0].ambassador.status).toBe("ended")
    expect(usd(report).balance).toBe(12.75)
  })
})

describe("buildReport balances, thresholds and payouts", () => {
  const w = window({ period: "2026-11" })
  // Net 85 earns 12.75; two of them make 25.50.
  const twoOrders = () => [order(), order()]

  it("holds a balance below the threshold: US$12.75 is under US$25", () => {
    const row = usd(buildReport({ ambassadors: [meiqi], orders: [order()], payouts: [], window: w }))
    expect(row.balance).toBe(12.75)
    expect(row.threshold).toBe(25)
    expect(row.meets_threshold).toBe(false)
    expect(row.payout_due).toBe(0)
  })

  it("pays at US$25 and above", () => {
    const row = usd(buildReport({ ambassadors: [meiqi], orders: twoOrders(), payouts: [], window: w }))
    expect(row.balance).toBe(25.5)
    expect(row.meets_threshold).toBe(true)
    expect(row.payout_due).toBe(25.5)
  })

  it("pays exactly at the threshold", () => {
    // net 166.67 -> commission 25.00
    const exact = order({ items: [{ quantity: 1, subtotal: 166.67, discount_total: 0, returned_quantity: 0 }] })
    const row = usd(buildReport({ ambassadors: [meiqi], orders: [exact], payouts: [], window: w }))
    expect(row.balance).toBe(25)
    expect(row.meets_threshold).toBe(true)
  })

  it("uses C$35 for Canadian dollars", () => {
    const cadOrder = (net: number) =>
      order({
        adjustment_codes: ["JORDAN15"],
        adjustment_promotion_ids: ["promo_2"],
        currency_code: "cad",
        items: [{ quantity: 1, subtotal: net, discount_total: 0, returned_quantity: 0 }],
      })
    const below = buildReport({ ambassadors: [jordan], orders: [cadOrder(200)], payouts: [], window: w })
    // 200 * 0.15 = 30: above US$25 but below C$35.
    const row = below.ambassadors[0].currencies.find((c) => c.currency_code === "cad")!
    expect(row.balance).toBe(30)
    expect(row.threshold).toBe(35)
    expect(row.meets_threshold).toBe(false)
    const above = buildReport({ ambassadors: [jordan], orders: [cadOrder(240)], payouts: [], window: w })
    expect(above.ambassadors[0].currencies.find((c) => c.currency_code === "cad")!.meets_threshold).toBe(true)
  })

  it("reports each currency separately", () => {
    const cad = order({ currency_code: "cad" })
    const entry = buildReport({ ambassadors: [meiqi], orders: [order(), cad], payouts: [], window: w }).ambassadors[0]
    expect(entry.currencies.map((c) => [c.currency_code, c.lifetime_commission])).toEqual([
      ["cad", 12.75],
      ["usd", 12.75],
    ])
  })

  it("shows a zero row in the home currency for an ambassador with no orders", () => {
    const entry = buildReport({ ambassadors: [jordan], orders: [], payouts: [], window: w }).ambassadors[0]
    expect(entry.currencies).toHaveLength(1)
    expect(entry.currencies[0]).toMatchObject({ currency_code: "cad", balance: 0, threshold: 35 })
  })

  it("subtracts payouts so the rest rolls over", () => {
    const orders = [order(), order(), order()] // 38.25 earned
    const payouts: ReportPayout[] = [
      { ambassador_id: "amb_1", period: "2026-11", amount: 25.5, currency_code: "usd" },
    ]
    const row = usd(buildReport({ ambassadors: [meiqi], orders, payouts, window: w }))
    expect(row.lifetime_commission).toBe(38.25)
    expect(row.total_paid).toBe(25.5)
    expect(row.balance).toBe(12.75)
    expect(row.meets_threshold).toBe(false)
  })

  it("rolls a small balance into the next month until it reaches the threshold", () => {
    const first = order()
    const second = order({ fulfillments: [{ delivered_at: "2026-11-10T00:00:00Z" }], created_at: "2026-11-05T00:00:00Z" })
    const orders = [first, second]
    const nov = usd(buildReport({ ambassadors: [meiqi], orders, payouts: [], window: window({ period: "2026-11" }) }))
    expect(nov.balance).toBe(12.75)
    expect(nov.meets_threshold).toBe(false)
    const dec = usd(buildReport({ ambassadors: [meiqi], orders, payouts: [], window: window({ period: "2026-12" }) }))
    expect(dec.commission_in_period).toBe(12.75)
    expect(dec.balance).toBe(25.5)
    expect(dec.meets_threshold).toBe(true)
  })

  it("does not let a later month's payout change an earlier report", () => {
    const payouts: ReportPayout[] = [
      { ambassador_id: "amb_1", period: "2026-12", amount: 25.5, currency_code: "usd" },
    ]
    const row = usd(buildReport({ ambassadors: [meiqi], orders: twoOrders(), payouts, window: w }))
    expect(row.total_paid).toBe(0)
    expect(row.balance).toBe(25.5)
  })

  it("ignores another ambassador's payouts and matches currencies", () => {
    const payouts: ReportPayout[] = [
      { ambassador_id: "amb_2", period: "2026-11", amount: 10, currency_code: "usd" },
      { ambassador_id: "amb_1", period: "2026-11", amount: 5, currency_code: "CAD" },
    ]
    const entry = buildReport({ ambassadors: [meiqi], orders: [order()], payouts, window: w }).ambassadors[0]
    expect(entry.currencies.find((c) => c.currency_code === "usd")!.total_paid).toBe(0)
    const cad = entry.currencies.find((c) => c.currency_code === "cad")!
    expect(cad.total_paid).toBe(5)
    expect(cad.balance).toBe(-5)
  })

  it("subtracts returns and refunds from the balance", () => {
    const refunded = order({ refunded_total: 106, total: 106, tax_total: 6 })
    const row = usd(buildReport({ ambassadors: [meiqi], orders: [refunded], payouts: [], window: w }))
    expect(row.eligible_orders[0]).toMatchObject({ net: 0, commission: 0 })
    expect(row.balance).toBe(0)
  })

  it("names the payout method and address by country", () => {
    const report = buildReport({ ambassadors: [meiqi, jordan], orders: [], payouts: [], window: w })
    const byId = Object.fromEntries(report.ambassadors.map((a) => [a.ambassador.id, a]))
    expect(byId.amb_1).toMatchObject({ payout_method: "paypal", payout_to: "meiqi@example.com" })
    expect(byId.amb_2).toMatchObject({ payout_method: "interac_etransfer", payout_to: "pay@example.ca" })
  })

  it("sorts ambassadors by name and echoes the window", () => {
    const report = buildReport({ ambassadors: [meiqi, jordan], orders: [], payouts: [], window: window({ as_of: "2026-12-03" }) })
    expect(report.ambassadors.map((a) => a.ambassador.name)).toEqual(["Jordan", "Mei Qi"])
    expect(report).toMatchObject({
      period: "2026-12",
      as_of: "2026-12-03",
      period_start: "2026-12-01T00:00:00.000Z",
      cutoff: "2026-12-04T00:00:00.000Z",
    })
  })
})
