import { CONSENT_VERSION } from "../choice"
import { NOT_STARTED_REASONS, planStandingOrder, type OrderFacts } from "../plan-from-order"
import type { PriceBreak } from "../../wholesale-price-breaks"

const LADDER: PriceBreak[] = [
  { min_quantity: 1, max_quantity: 4, amount: 60 },
  { min_quantity: 5, max_quantity: null, amount: 55 },
]
const FLAT: PriceBreak[] = [{ min_quantity: 1, max_quantity: null, amount: 40 }]

const env = { STANDING_ORDERS_ENABLED: "true" }

const facts = (overrides: Partial<OrderFacts> = {}): OrderFacts => ({
  id: "order_1",
  // 2026-12-01 in Los Angeles, a Tuesday.
  created_at: "2026-12-02T03:00:00.000Z",
  customer_id: "cus_1",
  region_id: "reg_1",
  currency_code: "usd",
  sales_channel: { metadata: { handle: "wholesale" } },
  customer: { employee: { company: { id: "comp_1", status: "approved" } } },
  shipping_address: { id: "ordaddr_1", first_name: "Ada", address_1: "1 Main St", country_code: "us" },
  items: [
    { variant_id: "var_a", quantity: 5, product: { metadata: null } },
    { variant_id: "var_b", quantity: 2, product: { metadata: null } },
  ],
  cart: { metadata: { standing_order: { weeks: 4, day: 1, consent_version: CONSENT_VERSION } } },
  payment_collections: [
    {
      payments: [
        { provider_id: "pp_stripe_stripe", data: { setup_future_usage: "off_session", payment_method: "pm_1" } },
      ],
    },
  ],
  ...overrides,
})

const breaks = async () => ({ var_a: LADDER, var_b: FLAT })
const plan = async (f: OrderFacts, e: Record<string, string | undefined> = env) =>
  (await planStandingOrder(f, e, breaks)).plan
const reason = async (f: OrderFacts, e: Record<string, string | undefined> = env) =>
  (await planStandingOrder(f, e, breaks)).reason

describe("planStandingOrder", () => {
  it("plans the standing order, its items and the first run", async () => {
    expect(await plan(facts())).toEqual({
      customer_id: "cus_1",
      company_id: "comp_1",
      source_order_id: "order_1",
      region_id: "reg_1",
      currency_code: "usd",
      cadence_weeks: 4,
      ship_day: 1,
      next_ship_on: "2026-12-28",
      shipping_address: { first_name: "Ada", address_1: "1 Main St", country_code: "us" },
      provider_id: "pp_stripe_stripe",
      payment_method_id: "pm_1",
      card_brand: null,
      card_last4: null,
      consent_version: CONSENT_VERSION,
      consented_at: new Date("2026-12-02T03:00:00.000Z"),
      items: [
        { variant_id: "var_a", quantity: 5, held_amount: 55, held_until: "2027-06-01" },
        { variant_id: "var_b", quantity: 2, held_amount: 40, held_until: "2027-06-01" },
      ],
      runs: [{ ship_on: "2026-12-28", status: "scheduled" }],
    })
  })

  it("holds the price with the repeat-order discount in force", async () => {
    const planned = await plan(facts(), { ...env, STANDING_ORDERS_PERCENT_OFF: "10" })
    // 10% off 60 is 54, below the ladder's 55 at five bags.
    expect(planned?.items[0].held_amount).toBe(54)
    expect(planned?.items[1].held_amount).toBe(36)
  })

  it("leaves samples out and adds up lines of the same variant", async () => {
    const planned = await plan(
      facts({
        items: [
          { variant_id: "var_a", quantity: 2, product: { metadata: null } },
          { variant_id: "box", quantity: 1, product: { metadata: { kind: "sample" } } },
          { variant_id: "var_a", quantity: 3, product: { metadata: null } },
        ],
      }),
    )
    expect(planned?.items).toEqual([
      { variant_id: "var_a", quantity: 5, held_amount: 55, held_until: "2027-06-01" },
    ])
  })

  it("leaves out an item that has no price", async () => {
    const { plan: planned } = await planStandingOrder(facts(), env, async () => ({ var_a: LADDER }))
    expect(planned?.items.map((item) => item.variant_id)).toEqual(["var_a"])
  })

  it("plans nothing when no item has a price", async () => {
    expect(await planStandingOrder(facts(), env, async () => ({}))).toEqual({
      plan: null,
      reason: NOT_STARTED_REASONS.nothing,
    })
  })

  it("asks for the prices of the paid items only", async () => {
    const ask = jest.fn(async () => ({ var_a: LADDER }))
    await planStandingOrder(
      facts({
        items: [
          { variant_id: "var_a", quantity: 1, product: {} },
          { variant_id: "box", quantity: 1, product: { metadata: { kind: "sample" } } },
        ],
      }),
      env,
      ask,
    )
    expect(ask).toHaveBeenCalledWith(["var_a"])
  })

  it("plans nothing for an order of only a sample", async () => {
    const ask = jest.fn()
    const only = facts({
      items: [{ variant_id: "box", quantity: 1, product: { metadata: { kind: "sample" } } }],
    })
    expect(await planStandingOrder(only, env, ask)).toEqual({ plan: null, reason: NOT_STARTED_REASONS.nothing })
    expect(ask).not.toHaveBeenCalled()
  })

  it.each([
    ["the switch is off", facts(), {}],
    ["the switch is not exactly true", facts(), { STANDING_ORDERS_ENABLED: "1" }],
    ["no choice was made", facts({ cart: { metadata: {} } }), env],
    [
      "the order was placed by a run",
      facts({
        cart: {
          metadata: {
            standing_order: { weeks: 4, day: 1, consent_version: CONSENT_VERSION },
            standing_order_run_id: "sorun_1",
          },
        },
      }),
      env,
    ],
    ["there is no cart", facts({ cart: null }), env],
    [
      "the terms version is old",
      facts({ cart: { metadata: { standing_order: { weeks: 4, day: 1, consent_version: "x" } } } }),
      env,
    ],
    [
      "the company is pending",
      facts({ customer: { employee: { company: { id: "comp_1", status: "pending" } } } }),
      env,
    ],
    ["the buyer has no company", facts({ customer: { employee: null } }), env],
    ["the order is not signed in", facts({ customer_id: null }), env],
    ["the order is not wholesale", facts({ sales_channel: { metadata: { handle: "retail" } } }), env],
    ["the order has no shipping address", facts({ shipping_address: null }), env],
    ["the order has no region", facts({ region_id: null }), env],
    ["no card was saved", facts({ payment_collections: [] }), env],
    [
      "the card was not saved for later",
      facts({
        payment_collections: [
          { payments: [{ provider_id: "pp_stripe_stripe", data: { payment_method: "pm_1" } }] },
        ],
      }),
      env,
    ],
    [
      "the payment is by the manual provider outside tests",
      facts({ payment_collections: [{ payments: [{ provider_id: "pp_system_default", data: {} }] }] }),
      { ...env, NODE_ENV: "production" },
    ],
  ])("plans nothing when %s", async (_name, input, settings) => {
    expect(await plan(input as OrderFacts, settings)).toBeNull()
  })

  describe("why nothing was started", () => {
    const placedByRun = facts({
      cart: {
        metadata: {
          standing_order: { weeks: 4, day: 1, consent_version: CONSENT_VERSION },
          standing_order_run_id: "sorun_1",
        },
      },
    })
    it.each([
      ["no choice was made", facts({ cart: { metadata: {} } }), env],
      ["the terms version is old", facts({ cart: { metadata: { standing_order: { weeks: 4, day: 1, consent_version: "x" } } } }), env],
      ["the order was placed by a run", placedByRun, env],
      ["the switch is off and no choice was made", facts({ cart: null }), {}],
    ])("gives no reason when %s: nothing was asked for", async (_name, input, settings) => {
      expect(await planStandingOrder(input, settings, breaks)).toEqual({ plan: null, reason: null })
    })

    it.each([
      ["the switch is off", facts(), {}, NOT_STARTED_REASONS.off],
      ["the company is pending", facts({ customer: { employee: { company: { id: "comp_1", status: "pending" } } } }), env, NOT_STARTED_REASONS.company],
      ["the buyer has no company", facts({ customer: { employee: null } }), env, NOT_STARTED_REASONS.company],
      ["no card was saved", facts({ payment_collections: [] }), env, NOT_STARTED_REASONS.noCard],
      ["the order is not wholesale", facts({ sales_channel: { metadata: { handle: "retail" } } }), env, NOT_STARTED_REASONS.order],
      ["the order has no shipping address", facts({ shipping_address: null }), env, NOT_STARTED_REASONS.order],
      [
        "only a sample was ordered",
        facts({ items: [{ variant_id: "box", quantity: 1, product: { metadata: { kind: "sample" } } }] }),
        env,
        NOT_STARTED_REASONS.nothing,
      ],
    ])("says why when %s", async (_name, input, settings, why) => {
      expect(await reason(input as OrderFacts, settings)).toBe(why)
    })

    it("gives no reason with a plan", async () => {
      expect(await reason(facts())).toBeNull()
    })
  })

  it("accepts the manual provider when running tests", async () => {
    const planned = await plan(
      facts({ payment_collections: [{ payments: [{ provider_id: "pp_system_default", data: {} }] }] }),
      { ...env, NODE_ENV: "test" },
    )
    expect(planned).toMatchObject({ provider_id: "pp_system_default", payment_method_id: null })
  })

  it("dates the first run by the order's day in Los Angeles", async () => {
    // 02:00 UTC on 2026-12-08 is still the 7th in Los Angeles: a Monday.
    const planned = await plan(facts({ created_at: "2026-12-08T02:00:00.000Z" }))
    expect(planned?.next_ship_on).toBe("2027-01-04")
  })
})
