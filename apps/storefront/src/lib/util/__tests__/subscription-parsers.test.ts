import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  parseMixedSubscribeResult,
  parseOrderList,
  parsePaymentMethodList,
  parseRenewalShippingQuote,
  parseSubscribeResult,
  parseSubscriptionDetail,
  parseSubscriptionList,
  parseSubscriptionOffer,
} from "../subscription-parsers.ts"

const offerPayload = (overrides: Record<string, unknown> = {}) => ({
  subscription_offer: {
    is_subscription_available: true,
    product_id: "prod_1",
    variant_id: null,
    allowed_frequencies: [
      {
        frequency_interval: "week",
        frequency_value: 8,
        label: "Every 8 weeks",
        discount: { type: "percentage", value: 10 },
      },
    ],
    minimum_cycles: 1,
    trial: { is_enabled: false, days: null },
    ...overrides,
  },
})

describe("parseSubscriptionOffer", () => {
  it("parses an available offer", () => {
    const offer = parseSubscriptionOffer(offerPayload())
    assert.equal(offer?.product_id, "prod_1")
    assert.equal(offer?.allowed_frequencies.length, 1)
    assert.deepEqual(offer?.allowed_frequencies[0].discount, {
      type: "percentage",
      value: 10,
    })
    assert.equal(offer?.minimum_cycles, 1)
    assert.equal(offer?.trial_days, null)
  })

  it("reads trial days only when the trial is enabled", () => {
    const on = parseSubscriptionOffer(
      offerPayload({ trial: { is_enabled: true, days: 14 } })
    )
    assert.equal(on?.trial_days, 14)
    const off = parseSubscriptionOffer(
      offerPayload({ trial: { is_enabled: false, days: 14 } })
    )
    assert.equal(off?.trial_days, null)
  })

  it("returns null when unavailable, empty or malformed", () => {
    assert.equal(
      parseSubscriptionOffer(
        offerPayload({ is_subscription_available: false })
      ),
      null
    )
    assert.equal(
      parseSubscriptionOffer(offerPayload({ allowed_frequencies: [] })),
      null
    )
    assert.equal(
      parseSubscriptionOffer(
        offerPayload({
          allowed_frequencies: [
            { frequency_interval: "day", frequency_value: 1 },
          ],
        })
      ),
      null
    )
    assert.equal(parseSubscriptionOffer(null), null)
    assert.equal(parseSubscriptionOffer({ message: "Not found" }), null)
  })

  it("keeps a frequency whose discount is missing", () => {
    const offer = parseSubscriptionOffer(
      offerPayload({
        allowed_frequencies: [
          {
            frequency_interval: "month",
            frequency_value: 1,
            label: "Every month",
            discount: null,
          },
        ],
      })
    )
    assert.equal(offer?.allowed_frequencies[0].discount, null)
  })
})

describe("parseSubscriptionList and detail", () => {
  it("drops rows without an id or status", () => {
    const list = parseSubscriptionList({
      subscriptions: [
        {
          id: "sub_1",
          reference: "SUB-1",
          status: "active",
          next_renewal_at: "2027-01-16T00:00:00.000Z",
          active_cancellation_case: null,
        },
        { id: "sub_2" },
        "junk",
      ],
    })
    assert.equal(list.length, 1)
    assert.equal(list[0].reference, "SUB-1")
    assert.equal(parseSubscriptionList(undefined).length, 0)
  })

  it("parses the detail payload", () => {
    const detail = parseSubscriptionDetail({
      subscription: {
        id: "sub_1",
        reference: "SUB-1",
        status: "past_due",
        product_title: "Tin + Refill",
        frequency_interval: "week",
        frequency_value: 8,
        skip_next_cycle: true,
        next_renewal_at: "2027-01-16T00:00:00.000Z",
        shipping_address: {
          first_name: "A",
          last_name: "B",
          address_1: "1 Main",
          city: "Austin",
          postal_code: "78701",
          country_code: "us",
        },
        payment_status: "recovery_required",
        payment_method: {
          id: "pm_1",
          brand: "visa",
          last4: "4242",
          exp_month: 4,
          exp_year: 2030,
        },
        payment_recovery: {
          state: "open",
          retry_eligible: true,
          attempt_count: 1,
          max_attempts: 3,
        },
        active_cancellation_case: { id: "c1", status: "requested" },
      },
    })
    assert.equal(detail?.status, "past_due")
    assert.equal(detail?.skip_next_cycle, true)
    assert.equal(detail?.shipping_address?.city, "Austin")
    assert.equal(detail?.payment_method?.last4, "4242")
    assert.equal(detail?.payment_recovery?.retry_eligible, true)
    assert.equal(detail?.active_cancellation_case?.status, "requested")
  })

  it("reads whether a subscription was paused because its payment failed", () => {
    const base = { id: "sub_1", status: "paused", frequency_interval: "week", frequency_value: 4 }
    assert.equal(parseSubscriptionDetail({ subscription: { ...base, paused_for_payment: true } })?.paused_for_payment, true)
    assert.equal(parseSubscriptionDetail({ subscription: { ...base, paused_for_payment: false } })?.paused_for_payment, false)
    assert.equal(parseSubscriptionDetail({ subscription: base })?.paused_for_payment, false)
    assert.equal(parseSubscriptionDetail({ subscription: { ...base, paused_for_payment: "true" } })?.paused_for_payment, false)
  })

  it("rejects a detail payload without a cadence", () => {
    assert.equal(
      parseSubscriptionDetail({
        subscription: { id: "sub_1", status: "active" },
      }),
      null
    )
    assert.equal(parseSubscriptionDetail({}), null)
  })
})

describe("other payloads", () => {
  it("parses payment methods and tolerates a null provider", () => {
    const list = parsePaymentMethodList({
      payment_provider_id: "pp_stripe_stripe",
      payment_methods: [
        {
          id: "pm_1",
          provider_id: "pp_stripe_stripe",
          type: "card",
          brand: "visa",
          last4: "4242",
          exp_month: 4,
          exp_year: 2030,
          is_current: true,
        },
        {},
      ],
    })
    assert.equal(list.payment_methods.length, 1)
    assert.equal(list.payment_methods[0].is_current, true)
    assert.deepEqual(parsePaymentMethodList({ payment_provider_id: null }), {
      payment_provider_id: null,
      payment_methods: [],
    })
  })

  it("parses the subscribe response", () => {
    assert.deepEqual(
      parseSubscribeResult({
        type: "order",
        order: { id: "order_1", display_id: 5 },
        subscription: {
          id: "sub_1",
          next_renewal_at: "2027-01-16T00:00:00.000Z",
        },
      }),
      {
        order_id: "order_1",
        subscription_id: "sub_1",
        next_renewal_at: "2027-01-16T00:00:00.000Z",
      }
    )
    assert.equal(parseSubscribeResult({ type: "cart", cart: {} }), null)
    assert.equal(
      parseSubscribeResult({ type: "order", order: { id: "o" } }),
      null
    )
  })

  it("parses the mixed checkout response with every subscription", () => {
    assert.deepEqual(
      parseMixedSubscribeResult({
        type: "order",
        order: { id: "order_9" },
        subscriptions: [{ id: "sub_1" }, { id: "sub_2" }, {}],
      }),
      { order_id: "order_9", subscription_ids: ["sub_1", "sub_2"] }
    )
    assert.deepEqual(
      parseMixedSubscribeResult({
        type: "order",
        order: { id: "order_9" },
      }),
      { order_id: "order_9", subscription_ids: [] }
    )
    assert.equal(parseMixedSubscribeResult({ type: "cart" }), null)
    assert.equal(
      parseMixedSubscribeResult({ type: "order", order: {} }),
      null
    )
  })

  it("parses order rows", () => {
    const orders = parseOrderList({
      orders: [
        {
          id: "o1",
          display_id: 3,
          order_code: { code: "GR-7K3M9Q" },
          created_at: "2026-11-21T00:00:00Z",
          total: 45,
          currency_code: "usd",
          metadata: { subscription_id: "sub_1" },
        },
        { id: "o2" },
      ],
    })
    assert.equal(orders.length, 1)
    assert.equal(orders[0].metadata?.subscription_id, "sub_1")
    assert.equal(orders[0].order_code, "GR-7K3M9Q")
  })

  it("parses recurring quote fields from /store/retail-subscription-quote", () => {
    const parsed = parseSubscriptionOffer({
      ...offerPayload({ variant_id: "var_tin" }),
      recurring_variant_id: "var_refill",
      recurring_sku: "GR-CM-R30",
      recurring_unit_amount: 28,
      currency_code: "usd",
      renewal_shipping_required: true,
    })
    assert.equal(parsed?.recurring_variant_id, "var_refill")
    assert.equal(parsed?.recurring_sku, "GR-CM-R30")
    assert.equal(parsed?.recurring_unit_amount, 28)
    assert.equal(parsed?.recurring_currency_code, "usd")
    assert.equal(parsed?.renewal_shipping_required, true)
  })

  it("parses renewal shipping quotes including $0 free shipping", () => {
    assert.deepEqual(
      parseRenewalShippingQuote({
        shipping_option_id: "so_1",
        amount: 0,
        currency_code: "usd",
      }),
      { shipping_option_id: "so_1", amount: 0, currency_code: "usd" }
    )
    assert.equal(
      parseRenewalShippingQuote({ shipping_option_id: "so_1", amount: -1, currency_code: "usd" }),
      null
    )
    assert.equal(parseRenewalShippingQuote(null), null)
  })
})
