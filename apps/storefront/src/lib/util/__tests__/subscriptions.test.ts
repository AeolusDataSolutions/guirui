import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { SubscriptionOffer } from "../subscription-types.ts"

import {
  addCadence,
  buildAutoRenewalDisclosure,
  buildCancellationReason,
  buildSubscriptionConfirmationCopy,
  buildSubscriptionConsentLines,
  cadenceKey,
  canChangeQuantity,
  checkAddToCart,
  deriveFirstRenewalDate,
  describeCartConflict,
  describeCartIssue,
  formatCadence,
  formatDiscount,
  formatRenewalDate,
  getCartDiscountLabel,
  getAvailableActions,
  getItemCadence,
  getSubscriptionDisplayState,
  isStarterToRefillOffer,
  isSubscriptionCart,
  matchSubscriptionsToItems,
  resolveSubscriptionLine,
  resolveSubscriptionLines,
  matchSubscriptionOrders,
  parsePaymentMethodUpdateSummary,
  paymentMethodUpdateMessage,
  referenceMatchesOrder,
  planSubscriptionSplit,
  subscriptionDiscountAmount,
  subscriptionPrice,
  validateSubscriptionCart,
} from "../subscriptions.ts"

const sub = (quantity = 1, extra: Record<string, unknown> = {}) => ({
  id: "li_sub",
  product_id: "prod_1",
  variant_id: "variant_1",
  quantity,
  metadata: {
    is_subscription: true,
    frequency_interval: "week",
    frequency_value: 8,
    ...extra,
  },
})
const plain = { id: "li_plain", quantity: 2, metadata: null }

describe("cadence", () => {
  it("labels the cadence like the backend", () => {
    assert.equal(
      formatCadence({ frequency_interval: "week", frequency_value: 8 }),
      "Every 8 weeks"
    )
    assert.equal(
      formatCadence({ frequency_interval: "month", frequency_value: 1 }),
      "Every month"
    )
    assert.equal(
      cadenceKey({ frequency_interval: "week", frequency_value: 8 }),
      "week:8"
    )
  })

  it("reads the cadence from line item metadata", () => {
    assert.deepEqual(getItemCadence(sub()), {
      frequency_interval: "week",
      frequency_value: 8,
    })
    assert.equal(
      getItemCadence(sub(1, { frequency_value: "8" }))?.frequency_value,
      8
    )
    assert.equal(getItemCadence(sub(1, { frequency_value: 0 })), null)
    assert.equal(getItemCadence(sub(1, { frequency_interval: "day" })), null)
    assert.equal(getItemCadence(plain), null)
  })
})

describe("discount math", () => {
  it("applies a percentage and rounds to cents", () => {
    assert.equal(
      subscriptionDiscountAmount(25, { type: "percentage", value: 10 }),
      2.5
    )
    assert.equal(subscriptionPrice(25, { type: "percentage", value: 10 }), 22.5)
    assert.equal(
      subscriptionPrice(19.99, { type: "percentage", value: 10 }),
      17.99
    )
  })

  it("applies a fixed amount and never goes below zero", () => {
    assert.equal(subscriptionPrice(25, { type: "fixed", value: 5 }), 20)
    assert.equal(subscriptionPrice(3, { type: "fixed", value: 5 }), 0)
    assert.equal(subscriptionPrice(25, { type: "percentage", value: 150 }), 0)
  })

  it("leaves the price alone without a usable discount", () => {
    assert.equal(subscriptionPrice(25, null), 25)
    assert.equal(subscriptionPrice(25, { type: "percentage", value: 0 }), 25)
    assert.equal(subscriptionPrice(0, { type: "percentage", value: 10 }), 0)
  })

  it("formats the discount", () => {
    assert.equal(
      formatDiscount({ type: "percentage", value: 10 }, (n) => `$${n}`),
      "10%"
    )
    assert.equal(
      formatDiscount({ type: "fixed", value: 5 }, (n) => `$${n}`),
      "$5"
    )
  })
})

describe("cart rules", () => {
  it("detects a subscription cart", () => {
    assert.equal(isSubscriptionCart({ items: [sub()] }), true)
    assert.equal(isSubscriptionCart({ items: [plain] }), false)
    assert.equal(isSubscriptionCart(null), false)
    assert.equal(
      isSubscriptionCart({
        items: [{ metadata: { is_subscription: "true" } }],
      }),
      true
    )
  })

  it("accepts a lone subscription of quantity one", () => {
    assert.equal(validateSubscriptionCart({ items: [sub()] }), null)
    assert.equal(validateSubscriptionCart({ items: [plain] }), null)
  })

  it("rejects mixed carts, several subscriptions and bad quantities", () => {
    assert.equal(
      validateSubscriptionCart({ items: [sub(), plain] }),
      "mixed_cart"
    )
    assert.equal(
      validateSubscriptionCart({ items: [sub(), { ...sub(), id: "li_2" }] }),
      "multiple_subscriptions"
    )
    assert.equal(validateSubscriptionCart({ items: [sub(2)] }), "quantity")
    assert.equal(
      validateSubscriptionCart({ items: [sub(1, { frequency_value: null })] }),
      "invalid_cadence"
    )
  })

  it("accepts mixed carts when the single-checkout flag is on", () => {
    process.env.NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED = "true"
    try {
      assert.equal(validateSubscriptionCart({ items: [sub(), plain] }), null)
      assert.equal(
        validateSubscriptionCart({
          items: [sub(), { ...sub(), id: "li_2" }, plain],
        }),
        null
      )
      assert.equal(
        validateSubscriptionCart({
          items: [sub(), { ...sub(2), id: "li_2" }],
        }),
        "quantity"
      )
      assert.equal(
        validateSubscriptionCart({
          items: [sub(), { ...sub(1, { frequency_value: null }), id: "li_2" }],
        }),
        "invalid_cadence"
      )
    } finally {
      delete process.env.NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED
    }
  })

  it("allows adding across the subscription boundary (split happens at checkout)", () => {
    assert.equal(checkAddToCart([], "subscription"), null)
    assert.equal(checkAddToCart([], "one_time"), null)
    assert.equal(checkAddToCart([plain], "one_time"), null)
    assert.equal(checkAddToCart([plain], "subscription"), null)
    assert.equal(checkAddToCart([sub()], "one_time"), null)
    assert.equal(checkAddToCart([sub()], "subscription"), null)
    assert.equal(
      checkAddToCart([sub(), { ...sub(), id: "li_2" }], "one_time"),
      null
    )
    assert.equal(checkAddToCart(null, "subscription"), null)
  })

  it("plans splits only for mixed or multiple-subscription carts", () => {
    const empty = planSubscriptionSplit([])
    assert.deepEqual(empty.subscriptionItems, [])
    assert.deepEqual(empty.oneTimeItems, [])
    assert.equal(empty.needsSplit, false)

    const oneTimeOnly = planSubscriptionSplit([plain])
    assert.equal(oneTimeOnly.needsSplit, false)
    assert.deepEqual(oneTimeOnly.oneTimeItems, [plain])

    const singleSub = planSubscriptionSplit([sub()])
    assert.equal(singleSub.needsSplit, false)
    assert.equal(singleSub.subscriptionItems.length, 1)

    const mixed = planSubscriptionSplit([sub(), plain])
    assert.equal(mixed.needsSplit, true)
    assert.equal(mixed.subscriptionItems.length, 1)
    assert.deepEqual(mixed.oneTimeItems, [plain])

    const twoSubs = planSubscriptionSplit([sub(), { ...sub(), id: "li_2" }])
    assert.equal(twoSubs.needsSplit, true)
    assert.equal(twoSubs.subscriptionItems.length, 2)
    assert.deepEqual(twoSubs.oneTimeItems, [])

    const all = planSubscriptionSplit([
      sub(),
      { ...sub(), id: "li_2" },
      plain,
    ])
    assert.equal(all.needsSplit, true)
    assert.equal(all.subscriptionItems.length, 2)
    assert.deepEqual(all.oneTimeItems, [plain])

    assert.equal(planSubscriptionSplit(null).needsSplit, false)
    assert.equal(planSubscriptionSplit(undefined).needsSplit, false)
  })

  it("words the mixed-cart notice as an automatic split at checkout", () => {
    assert.equal(
      describeCartIssue("mixed_cart"),
      "Subscriptions check out separately. Continue and we'll separate your subscription from the other items when you check out."
    )
  })

  it("words the conflict for each direction", () => {
    assert.equal(
      describeCartConflict("subscription", "cart_has_items").replaceLabel,
      "Replace my cart with this subscription"
    )
    assert.equal(
      describeCartConflict("subscription", "cart_has_items").keepLabel,
      "Keep my cart"
    )
    assert.equal(
      describeCartConflict("one_time", "cart_has_subscription").keepLabel,
      "Keep my subscription"
    )
  })

  it("fixes subscription lines at quantity one", () => {
    assert.equal(canChangeQuantity(sub()), false)
    assert.equal(canChangeQuantity(plain), true)
  })

  it("labels the discount row", () => {
    assert.equal(
      getCartDiscountLabel({ items: [sub()], promotions: [] }),
      "Subscription discount"
    )
    assert.equal(
      getCartDiscountLabel({ items: [sub()], promotions: [{}] }),
      "Discount"
    )
    assert.equal(getCartDiscountLabel({ items: [plain] }), "Discount")
  })
})

describe("renewal dates", () => {
  const start = new Date("2026-11-21T10:00:00.000Z")
  const weekly8 = { frequency_interval: "week", frequency_value: 8 } as const

  it("adds weeks, months and years in UTC", () => {
    assert.equal(
      addCadence(start, weekly8).toISOString(),
      "2027-01-16T10:00:00.000Z"
    )
    assert.equal(
      addCadence(start, {
        frequency_interval: "month",
        frequency_value: 2,
      }).toISOString(),
      "2027-01-21T10:00:00.000Z"
    )
    assert.equal(
      addCadence(start, {
        frequency_interval: "year",
        frequency_value: 1,
      }).toISOString(),
      "2027-11-21T10:00:00.000Z"
    )
  })

  it("does not change the start date", () => {
    addCadence(start, weekly8)
    assert.equal(start.toISOString(), "2026-11-21T10:00:00.000Z")
  })

  it("starts renewals after the trial when there is one", () => {
    assert.equal(
      deriveFirstRenewalDate(start, weekly8, 14).toISOString(),
      "2026-12-05T10:00:00.000Z"
    )
    assert.equal(
      deriveFirstRenewalDate(start, weekly8, null).toISOString(),
      "2027-01-16T10:00:00.000Z"
    )
    assert.equal(
      deriveFirstRenewalDate(start, weekly8, 0).toISOString(),
      "2027-01-16T10:00:00.000Z"
    )
  })

  it("formats dates in UTC and tolerates bad input", () => {
    assert.equal(formatRenewalDate("2027-01-16T23:30:00.000Z"), "Jan 16, 2027")
    assert.equal(formatRenewalDate(null), null)
    assert.equal(formatRenewalDate("not a date"), null)
  })
})

describe("auto-renewal disclosure", () => {
  const base = {
    productTitle: "Tin + Refill",
    cadence: { frequency_interval: "week", frequency_value: 8 },
    totalLabel: "$45.00",
    discountLabel: "10%",
    firstRenewalDate: new Date("2027-01-16T10:00:00.000Z"),
    trialDays: null,
    minimumCycles: 1,
  } as const

  it("states the price, schedule, cancellation and minimum", () => {
    const text = buildAutoRenewalDisclosure(base)
    assert.match(text, /You are subscribing to Tin \+ Refill\./)
    assert.match(
      text,
      /charged \$45\.00 \(price after 10% off, plus shipping and tax\) today/
    )
    assert.match(
      text,
      /then \$45\.00 every 8 weeks, starting Jan 16, 2027, until you cancel/
    )
    assert.match(text, /Cancel future renewals in your account\. No minimum\./)
  })

  it("describes a trial and a minimum term", () => {
    const text = buildAutoRenewalDisclosure({
      ...base,
      trialDays: 14,
      minimumCycles: 3,
    })
    assert.match(text, /on Jan 16, 2027 and every 8 weeks after that/)
    assert.match(text, /Cancel future renewals in your account\. This plan has a minimum of 3 deliveries\./)
    assert.doesNotMatch(text, /Cancel any time/)
    assert.doesNotMatch(text, /no minimum/)
  })

  it("omits the discount wording when there is none", () => {
    const text = buildAutoRenewalDisclosure({ ...base, discountLabel: null })
    assert.match(text, /\(including shipping and tax\)/)
  })
})

describe("account helpers", () => {
  it("resolves the display state", () => {
    assert.equal(
      getSubscriptionDisplayState({
        status: "active",
        active_cancellation_case: null,
      }),
      "active"
    )
    assert.equal(
      getSubscriptionDisplayState({
        status: "paused",
        active_cancellation_case: null,
      }),
      "paused"
    )
    assert.equal(
      getSubscriptionDisplayState({
        status: "past_due",
        active_cancellation_case: null,
      }),
      "past_due"
    )
    assert.equal(
      getSubscriptionDisplayState({
        status: "active",
        active_cancellation_case: { id: "c", status: "requested" },
      }),
      "cancellation_requested"
    )
    assert.equal(
      getSubscriptionDisplayState({
        status: "cancelled",
        active_cancellation_case: null,
      }),
      "cancelled"
    )
  })

  it("offers actions that fit the status", () => {
    assert.deepEqual(
      getAvailableActions({ status: "active", skip_next_cycle: false }),
      {
        skip: true,
        pause: true,
        resume: false,
        cancel: true,
        editAddress: true,
        editPayment: true,
      }
    )
    assert.equal(
      getAvailableActions({ status: "active", skip_next_cycle: true }).skip,
      false
    )
    assert.equal(
      getAvailableActions({ status: "paused", skip_next_cycle: false }).resume,
      true
    )
    assert.equal(
      getAvailableActions({ status: "cancelled", skip_next_cycle: false })
        .cancel,
      false
    )
  })

  it("matches renewal orders by metadata and the first order by reference", () => {
    const orders = [
      {
        id: "o1",
        display_id: 41,
        created_at: "2026-11-01T00:00:00Z",
        total: 45,
        currency_code: "usd",
        metadata: null,
      },
      {
        id: "o2",
        display_id: 60,
        created_at: "2027-01-16T00:00:00Z",
        total: 45,
        currency_code: "usd",
        metadata: { subscription_id: "sub_1" },
      },
      {
        id: "o3",
        display_id: 61,
        created_at: "2027-01-17T00:00:00Z",
        total: 45,
        currency_code: "usd",
        metadata: { subscription_id: "sub_2" },
      },
    ]
    const matched = matchSubscriptionOrders(orders, {
      id: "sub_1",
      reference: "SUB-41",
    })
    assert.deepEqual(
      matched.map((m) => [m.order.id, m.kind]),
      [
        ["o2", "renewal"],
        ["o1", "first"],
      ]
    )
  })

  it("matches the first order by order code for new references and by display id for old ones", () => {
    const orders = [
      {
        id: "o1",
        display_id: 41,
        order_code: "GR-XGTM4D",
        created_at: "2026-11-01T00:00:00Z",
        total: 45,
        currency_code: "usd",
        metadata: null,
      },
      {
        id: "o2",
        display_id: 42,
        order_code: "GR-AAAAAA",
        created_at: "2026-11-02T00:00:00Z",
        total: 45,
        currency_code: "usd",
        metadata: null,
      },
    ]
    const byCode = matchSubscriptionOrders(orders, {
      id: "sub_1",
      reference: "SUB-XGTM4D",
    })
    assert.deepEqual(byCode.map((m) => m.order.id), ["o1"])
    const legacy = matchSubscriptionOrders(orders, {
      id: "sub_2",
      reference: "SUB-42",
    })
    assert.deepEqual(legacy.map((m) => m.order.id), ["o2"])
    assert.equal(referenceMatchesOrder("SUB-41", { display_id: 41 }), true)
    assert.equal(referenceMatchesOrder("SUB-XGTM4D", { display_id: 41 }), false)
  })

  it("matches every subscription started by a mixed order, without overmatching", () => {
    const order = { display_id: 7, order_code: "GR-ABC123" }
    assert.equal(referenceMatchesOrder("SUB-ABC123", order), true)
    assert.equal(referenceMatchesOrder("SUB-ABC123-2", order), true)
    assert.equal(referenceMatchesOrder("SUB-ABC123-3", order), true)
    assert.equal(referenceMatchesOrder("SUB-ABC1234", order), false)
    assert.equal(referenceMatchesOrder("SUB-ABC123-1", order), false)
    assert.equal(referenceMatchesOrder("SUB-8", { display_id: 8 }), true)
  })

  it("builds a non empty cancellation reason", () => {
    assert.equal(buildCancellationReason("price", "  Too much  "), "Too much")
    assert.equal(buildCancellationReason("price", ""), "Too expensive")
    assert.equal(buildCancellationReason("", ""), "No reason given")
  })
})

describe("resolveSubscriptionLine", () => {
  const offer: SubscriptionOffer = {
    product_id: "prod_1",
    variant_id: "variant_1",
    allowed_frequencies: [
      {
        frequency_interval: "week",
        frequency_value: 8,
        label: "Every 8 weeks",
        discount: { type: "percentage", value: 10 },
      },
    ],
    minimum_cycles: 1,
    trial_days: null,
  }

  it("returns the line, its cadence and the matching offer frequency", () => {
    const resolved = resolveSubscriptionLine({ items: [sub()] }, offer)
    assert.equal(resolved?.item.id, "li_sub")
    assert.equal(resolved?.frequency.discount?.value, 10)
  })

  it("rejects mismatched product and variant identities", () => {
    for (const item of [{ ...sub(), product_id: "other" }, { ...sub(), variant_id: "other" }, { ...sub(), variant_id: null }]) {
      assert.equal(resolveSubscriptionLine({ items: [item] }, offer), null)
    }
  })

  it("returns null without an offer, for a mixed cart or an unknown cadence", () => {
    assert.equal(resolveSubscriptionLine({ items: [sub()] }, null), null)
    assert.equal(
      resolveSubscriptionLine({ items: [sub(), plain] }, offer),
      null
    )
    assert.equal(
      resolveSubscriptionLine(
        { items: [sub(1, { frequency_value: 4 })] },
        offer
      ),
      null
    )
    assert.equal(resolveSubscriptionLine({ items: [plain] }, offer), null)
  })
})

describe("mixed cart subscription lines", () => {
  const second = {
    id: "li_sub_2",
    product_id: "prod_2",
    variant_id: "variant_2",
    quantity: 1,
    metadata: {
      is_subscription: true,
      frequency_interval: "week",
      frequency_value: 4,
    },
  }
  const secondOffer: SubscriptionOffer = {
    product_id: "prod_2",
    variant_id: "variant_2",
    allowed_frequencies: [
      {
        frequency_interval: "week",
        frequency_value: 4,
        label: "Every 4 weeks",
        discount: { type: "fixed", value: 5 },
      },
    ],
    minimum_cycles: null,
    trial_days: null,
  }

  it("resolves every subscription line against its own offer", () => {
    process.env.NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED = "true"
    try {
      const firstOffer: SubscriptionOffer = {
        product_id: "prod_1",
        variant_id: "variant_1",
        allowed_frequencies: [
          {
            frequency_interval: "week",
            frequency_value: 8,
            label: "Every 8 weeks",
            discount: null,
          },
        ],
        minimum_cycles: null,
        trial_days: null,
      }
      const resolved = resolveSubscriptionLines(
        { items: [sub(), second, plain] },
        [firstOffer, secondOffer]
      )
      assert.equal(resolved?.length, 2)
      assert.equal(resolved?.[0].item.id, "li_sub")
      assert.equal(resolved?.[1].cadence.frequency_value, 4)
      assert.equal(
        resolveSubscriptionLines({ items: [sub(), second] }, [firstOffer]),
        null
      )
    } finally {
      delete process.env.NEXT_PUBLIC_MIXED_SUBSCRIPTION_CHECKOUT_ENABLED
    }
  })

  it("pairs a starter tin with the subscription that renews a refill", () => {
    const orderItems = [
      {
        id: "li_tin",
        product_id: "prod_1",
        variant_id: "variant_tin",
        quantity: 1,
        metadata: { is_subscription: true },
      },
      { ...plain, product_id: "prod_9", variant_id: "variant_9" },
    ]
    const subscriptions = [
      { id: "sub_1", product_id: "prod_1", variant_id: "variant_refill" },
      { id: "sub_other", product_id: "prod_other", variant_id: "variant_x" },
    ]
    const paired = matchSubscriptionsToItems(orderItems, subscriptions)
    assert.equal(paired[0].subscription?.id, "sub_1")
    assert.equal(paired[1].subscription, null)
  })

  it("builds a consent line per subscription with product, variant, cadence and renewal price", () => {
    const lines = buildSubscriptionConsentLines({
      items: [
        {
          ...sub(),
          product_title: "Ceremonial Matcha",
          variant_title: "Refillable Tin",
          unit_price: 30,
        },
        {
          ...second,
          product_title: "Hojicha",
          variant_title: "30g Refill",
          unit_price: 40,
        },
      ],
      offers: [
        {
          product_id: "prod_1",
          variant_id: "variant_1",
          allowed_frequencies: [
            {
              frequency_interval: "week",
              frequency_value: 8,
              label: "Every 8 weeks",
              discount: { type: "percentage", value: 10 },
            },
          ],
          minimum_cycles: null,
          trial_days: null,
        },
        {
          ...secondOffer,
          recurring_variant_id: "variant_refill",
          recurring_unit_amount: 40,
          recurring_currency_code: "usd",
        },
      ],
      currencyCode: "usd",
    })
    assert.equal(lines?.length, 2)
    assert.deepEqual(
      lines?.map((line) => [line.productTitle, line.variantTitle, line.cadenceLabel, line.renewalPrice]),
      [
        ["Ceremonial Matcha", "Refillable Tin", "Every 8 weeks", 27],
        ["Hojicha", "30g Refill", "Every 4 weeks", 35],
      ]
    )
  })
})

describe("buildSubscriptionConfirmationCopy", () => {
  it("includes cadence, next delivery date, and account link note", () => {
    assert.equal(
      buildSubscriptionConfirmationCopy({
        cadence: { frequency_interval: "week", frequency_value: 4 },
        nextDate: "Jan 16, 2027",
      }),
      "Renews every 4 weeks. Next delivery on Jan 16, 2027. Manage it in your account."
    )
  })

  it("handles missing cadence or next delivery date gracefully", () => {
    assert.equal(
      buildSubscriptionConfirmationCopy({
        cadence: { frequency_interval: "month", frequency_value: 1 },
        nextDate: null,
      }),
      "Renews every month. Manage it in your account."
    )
    assert.equal(
      buildSubscriptionConfirmationCopy({
        cadence: null,
        nextDate: "Jan 16, 2027",
      }),
      "Next delivery on Jan 16, 2027. Manage it in your account."
    )
    assert.equal(
      buildSubscriptionConfirmationCopy({
        cadence: null,
        nextDate: null,
      }),
      "Manage it in your account."
    )
    assert.equal(
      buildSubscriptionConfirmationCopy({
        cadence: { frequency_interval: "week", frequency_value: 4 },
        nextDate: "Jan 16, 2027",
        starterToRefill: true,
      }),
      "First shipment includes the refillable tin + 30g refill; renewals ship a 30g refill. Renews every 4 weeks. Next delivery on Jan 16, 2027. Manage it in your account."
    )
  })
})

describe("isStarterToRefillOffer", () => {
  it("detects starter-to-refill offers only when variant_id differs and recurring_unit_amount > 0", () => {
    const base = {
      product_id: "prod_1",
      variant_id: "var_tin",
      allowed_frequencies: [],
      minimum_cycles: null,
      trial_days: null,
    }
    assert.equal(
      isStarterToRefillOffer({
        ...base,
        recurring_variant_id: "var_refill",
        recurring_unit_amount: 28,
      }),
      true
    )
    assert.equal(
      isStarterToRefillOffer({
        ...base,
        recurring_variant_id: "var_tin",
        recurring_unit_amount: 28,
      }),
      false
    )
    assert.equal(
      isStarterToRefillOffer({
        ...base,
        recurring_variant_id: "var_refill",
        recurring_unit_amount: 0,
      }),
      false
    )
  })
})

describe("two-phase starter-to-refill disclosure", () => {
  it("describes the starter charge and recurring refill price with shipping", () => {
    const text = buildAutoRenewalDisclosure({
      productTitle: "Ceremonial Matcha",
      cadence: { frequency_interval: "week", frequency_value: 4 },
      totalLabel: "$34.20",
      discountLabel: "10%",
      firstRenewalDate: new Date("2027-01-06T00:00:00Z"),
      trialDays: null,
      minimumCycles: null,
      starterToRefill: {
        recurringMerchandiseLabel: "$25.20",
        recurringShippingLabel: "$5.00",
      },
    })
    assert.ok(text.includes("$34.20 today for your first shipment (Refillable Tin + 30g Refill)"))
    assert.ok(text.includes("then $25.20 (10% off current catalog price, plus $5.00 shipping and tax) every 4 weeks for a 30g refill"))
  })

  it("handles free renewal shipping in the disclosure", () => {
    const text = buildAutoRenewalDisclosure({
      productTitle: "Ceremonial Matcha",
      cadence: { frequency_interval: "week", frequency_value: 8 },
      totalLabel: "$34.20",
      discountLabel: "10%",
      firstRenewalDate: new Date("2027-02-03T00:00:00Z"),
      trialDays: null,
      minimumCycles: null,
      starterToRefill: {
        recurringMerchandiseLabel: "$25.20",
        recurringShippingLabel: "free",
      },
    })
    assert.ok(text.includes("plus free shipping and tax"))
  })
})

describe("card update fan-out message", () => {
  it("keeps the single-subscription message", () => {
    assert.equal(
      paymentMethodUpdateMessage({ updated: 1, failed: 0 }),
      "Your renewals will use this card."
    )
    assert.equal(paymentMethodUpdateMessage(null), "Your renewals will use this card.")
  })

  it("counts every renewed subscription", () => {
    assert.equal(
      paymentMethodUpdateMessage({ updated: 3, failed: 0 }),
      "Card updated for 3 subscriptions."
    )
  })

  it("reports a partial update with the updated count of the total", () => {
    assert.equal(
      paymentMethodUpdateMessage({ updated: 2, failed: 1 }),
      "Card updated for 2 of 3 subscriptions. Open the others to update them."
    )
  })

  it("reads the counts from the response and ignores other shapes", () => {
    assert.deepEqual(parsePaymentMethodUpdateSummary({ updated_ids: ["a", "b"], failed_ids: [] }), {
      updated: 2,
      failed: 0,
    })
    assert.deepEqual(parsePaymentMethodUpdateSummary({ updated_ids: ["a"], failed_ids: ["b"] }), {
      updated: 1,
      failed: 1,
    })
    assert.equal(parsePaymentMethodUpdateSummary({ payment_method_id: "pm_1" }), null)
    assert.equal(parsePaymentMethodUpdateSummary(null), null)
  })
})
