import { StandingOrderEvents } from "../event-names"
import { dispatchKlaviyoEvent } from "../../klaviyo"
import { buildNotStartedNotice, buildStandingOrderNotices, type NoticeInput } from "../events"

const NOTIFY = "owner@example.com"

const input = (changes: Partial<NoticeInput> = {}): NoticeInput => ({
  event: StandingOrderEvents.Reminder,
  standingOrder: {
    id: "sord_1",
    currency_code: "usd",
    cadence_weeks: 4,
    card_brand: "visa",
    card_last4: "4242",
    next_ship_on: "2027-01-12",
    country_code: "us",
  },
  run: {
    id: "sorun_1",
    ship_on: "2027-01-12",
    attempt: 1,
    retry_on: null,
    told_amount: 365.85,
    reminded_at: "2027-01-08T20:00:00.000Z",
  },
  items: [{ product_title: "Ceremonial", variant_title: "100 g", quantity: 5, unit_price: 73.17 }],
  buyer: { email: "ada@cafe.example.com", first_name: "Ada", last_name: "Buyer" },
  companyName: "Test Cafe",
  notifyEmail: NOTIFY,
  ...changes,
})

const saved = process.env.WHOLESALE_URL
beforeEach(() => {
  process.env.WHOLESALE_URL = "https://wholesale.example.com/"
})
afterAll(() => {
  if (saved === undefined) {
    delete process.env.WHOLESALE_URL
  } else {
    process.env.WHOLESALE_URL = saved
  }
})

describe("buildStandingOrderNotices", () => {
  it("builds the reminder for the buyer with everything they are told", () => {
    const [notice, ...others] = buildStandingOrderNotices(input())
    expect(others).toEqual([])
    expect(notice.metricName).toBe("Standing Order Reminder")
    expect(notice.profile).toEqual({ email: "ada@cafe.example.com", first_name: "Ada", last_name: "Buyer" })
    expect(notice.uniqueId).toBe("standing_order.reminder:sorun_1:2027-01-12:2027-01-08T20:00:00.000Z")
    expect(notice.properties).toEqual({
      StandingOrderId: "sord_1",
      RunId: "sorun_1",
      ShipDate: "2027-01-12",
      ChargeDate: "2027-01-11",
      Items: [{ ProductTitle: "Ceremonial", VariantTitle: "100 g", Quantity: 5, UnitPrice: 73.17 }],
      Total: 365.85,
      Currency: "usd",
      CardBrand: "visa",
      CardLast4: "4242",
      CadenceWeeks: 4,
      AccountURL: "https://wholesale.example.com/us/account/standing-orders/sord_1",
    })
  })

  it("uses the country of the shipping address in the account link", () => {
    const [notice] = buildStandingOrderNotices(
      input({ standingOrder: { ...input().standingOrder, country_code: "CA" } }),
    )
    expect(notice.properties.AccountURL).toBe("https://wholesale.example.com/ca/account/standing-orders/sord_1")
  })

  it("leaves the link out when the wholesale site is not configured", () => {
    delete process.env.WHOLESALE_URL
    const [notice] = buildStandingOrderNotices(input())
    expect(notice.properties).not.toHaveProperty("AccountURL")
  })

  it("starts with no run: the next ship date, no run id, no total", () => {
    const [notice] = buildStandingOrderNotices(input({ event: StandingOrderEvents.Started, run: null }))
    expect(notice.metricName).toBe("Standing Order Started")
    expect(notice.uniqueId).toBe("standing_order.started:sord_1")
    expect(notice.properties).toMatchObject({ ShipDate: "2027-01-12", ChargeDate: "2027-01-11" })
    expect(notice.properties).not.toHaveProperty("RunId")
    expect(notice.properties).not.toHaveProperty("Total")
  })

  it("tells only the buyer when an order is canceled, with the order id as the key", () => {
    const notices = buildStandingOrderNotices(input({ event: StandingOrderEvents.Canceled, run: null }))
    expect(notices.map(({ metricName, profile }) => [metricName, profile.email])).toEqual([
      ["Standing Order Canceled", "ada@cafe.example.com"],
    ])
    expect(notices[0].uniqueId).toBe("standing_order.canceled:sord_1")
  })

  it.each([
    [StandingOrderEvents.Held, "Standing Order Held"],
    [StandingOrderEvents.Paused, "Standing Order Paused"],
    [StandingOrderEvents.PaymentFailed, "Standing Order Payment Failed"],
  ])("tells the buyer and the owner about %s", (event, metric) => {
    const notices = buildStandingOrderNotices(
      input({ event, reason: "Your card was declined: insufficient_funds", reasonCode: "card_declined" }),
    )
    expect(notices.map(({ metricName, profile }) => [metricName, profile.email])).toEqual([
      [metric, "ada@cafe.example.com"],
      [metric, NOTIFY],
    ])
    expect(notices[0].properties).toMatchObject({ ReasonCode: "card_declined", Reason: "Your card was declined." })
    expect(notices[1].properties).toMatchObject({
      ReasonCode: "card_declined",
      Reason: "Your card was declined.",
      ReasonDetail: "Your card was declined: insufficient_funds",
      Audience: "internal",
      BuyerEmail: "ada@cafe.example.com",
      CompanyName: "Test Cafe",
    })
    expect(notices[0].properties).not.toHaveProperty("Audience")
    expect(new Set(notices.map(({ uniqueId }) => uniqueId)).size).toBe(2)
  })

  it("never gives the buyer the raw reason, only its code in plain words", () => {
    const raw = "The run kept failing: connect ECONNREFUSED 10.0.0.5:5432"
    const [buyer, owner] = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.Held, reason: raw, reasonCode: "other" }),
    )
    expect(JSON.stringify(buyer.properties)).not.toContain("ECONNREFUSED")
    expect(buyer.properties).toMatchObject({ ReasonCode: "other" })
    expect(buyer.properties).not.toHaveProperty("ReasonDetail")
    expect(owner.properties.ReasonDetail).toBe(raw)
  })

  it("gives an unknown reason with no code as other", () => {
    const [buyer] = buildStandingOrderNotices(input({ event: StandingOrderEvents.Held, reason: "Something new." }))
    expect(buyer.properties.ReasonCode).toBe("other")
    expect(buyer.properties.Reason).not.toBe("Something new.")
  })

  it("tells only the owner when a run needs attention", () => {
    const notices = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.NeedsAttention, reason: "The payment was refunded." }),
    )
    expect(notices.map(({ metricName, profile }) => [metricName, profile.email])).toEqual([
      ["Standing Order Needs Attention", NOTIFY],
    ])
    expect(notices[0].uniqueId).toBe("standing_order.needs_attention:sorun_1")
  })

  it("keys a failed payment by its attempt, so a second decline is sent too", () => {
    const first = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.PaymentFailed, run: { ...input().run!, attempt: 2 } }),
    )
    const second = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.PaymentFailed, run: { ...input().run!, attempt: 3 } }),
    )
    expect(first[0].uniqueId).toBe("standing_order.payment_failed:sorun_1:2")
    expect(second[0].uniqueId).not.toBe(first[0].uniqueId)
  })

  it("gives a run reminded again for a new date a new key", () => {
    const moved = buildStandingOrderNotices(
      input({ run: { ...input().run!, ship_on: "2027-01-19", reminded_at: "2027-01-15T20:00:00.000Z" } }),
    )
    expect(moved[0].uniqueId).not.toBe(buildStandingOrderNotices(input())[0].uniqueId)
  })

  it("keeps the same key when the same event is built again", () => {
    expect(buildStandingOrderNotices(input())[0].uniqueId).toBe(buildStandingOrderNotices(input())[0].uniqueId)
  })

  it("gives a reminder for a run tried again the dates of the retry", () => {
    const [notice] = buildStandingOrderNotices(input({ run: { ...input().run!, retry_on: "2027-01-20" } }))
    expect(notice.properties).toMatchObject({ ChargeDate: "2027-01-20", ShipDate: "2027-01-21" })
  })

  it("gives the retry date of a failed payment", () => {
    const [notice] = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.PaymentFailed, run: { ...input().run!, retry_on: "2027-01-13" } }),
    )
    expect(notice.properties.RetryDate).toBe("2027-01-13")
  })

  it("leaves out what is not known", () => {
    const [notice] = buildStandingOrderNotices(
      input({
        run: { ...input().run!, told_amount: null },
        items: [{ product_title: "Ceremonial", quantity: 2 }],
        standingOrder: { ...input().standingOrder, card_brand: null, card_last4: null },
      }),
    )
    expect(notice.properties).not.toHaveProperty("Total")
    expect(notice.properties.Items).toEqual([{ ProductTitle: "Ceremonial", Quantity: 2 }])
  })

  it("sends nothing to the buyer without an email, and still tells the owner", () => {
    const notices = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.Held, buyer: { email: null } }),
    )
    expect(notices.map(({ profile }) => profile.email)).toEqual([NOTIFY])
    expect(buildStandingOrderNotices(input({ buyer: { email: null } }))).toEqual([])
  })

  describe("prices", () => {
    it.each([
      StandingOrderEvents.Started,
      StandingOrderEvents.PaymentFailed,
      StandingOrderEvents.Held,
      StandingOrderEvents.Paused,
      StandingOrderEvents.Canceled,
      StandingOrderEvents.NeedsAttention,
    ])("are not in %s, which has only titles and quantities", (event) => {
      for (const notice of buildStandingOrderNotices(input({ event }))) {
        expect(notice.properties.Items).toEqual([{ ProductTitle: "Ceremonial", VariantTitle: "100 g", Quantity: 5 }])
      }
    })

    it("give the total only as told, never worked out", () => {
      const held = buildStandingOrderNotices(input({ event: StandingOrderEvents.Held }))
      expect(held.map(({ properties }) => properties.Total)).toEqual([365.85, 365.85])
      const unTold = buildStandingOrderNotices(
        input({ event: StandingOrderEvents.Held, run: { ...input().run!, told_amount: null } }),
      )
      expect(unTold.every(({ properties }) => !("Total" in properties))).toBe(true)
    })
  })

  describe("the card", () => {
    it.each([StandingOrderEvents.Reminder, StandingOrderEvents.PaymentFailed, StandingOrderEvents.NeedsAttention])(
      "is named in %s, to the owner too",
      (event) => {
        const notices = buildStandingOrderNotices(input({ event }))
        expect(notices.length).toBeGreaterThan(0)
        for (const { properties } of notices) {
          expect(properties).toMatchObject({ CardBrand: "visa", CardLast4: "4242" })
        }
      },
    )

    it.each([
      StandingOrderEvents.Started,
      StandingOrderEvents.Held,
      StandingOrderEvents.Paused,
      StandingOrderEvents.Canceled,
    ])("is not named in %s, for the buyer or the owner", (event) => {
      for (const { properties } of buildStandingOrderNotices(input({ event }))) {
        expect(properties).not.toHaveProperty("CardBrand")
        expect(properties).not.toHaveProperty("CardLast4")
      }
    })
  })

  describe("keys of events that happen again", () => {
    it.each([StandingOrderEvents.Held, StandingOrderEvents.Paused, StandingOrderEvents.NeedsAttention])(
      "tell %s apart by when it happened, and drop a repeat of the same one",
      (event) => {
        const keys = (at: string) => buildStandingOrderNotices(input({ event, at })).map(({ uniqueId }) => uniqueId)
        expect(keys("2027-01-10T10:00:00.000Z")).toEqual(keys("2027-01-10T10:00:00.000Z"))
        const later = keys("2027-02-01T10:00:00.000Z")
        expect(later.some((key) => keys("2027-01-10T10:00:00.000Z").includes(key))).toBe(false)
      },
    )

    it("keeps the key of a pause with no run to its order", () => {
      const [notice] = buildStandingOrderNotices(
        input({ event: StandingOrderEvents.Paused, run: null, at: "2027-01-10T10:00:00.000Z" }),
      )
      expect(notice.uniqueId).toBe("standing_order.paused:sord_1:2027-01-10T10:00:00.000Z")
    })
  })

  describe("without a Klaviyo key", () => {
    const savedKey = process.env.KLAVIYO_API_KEY
    afterEach(() => {
      if (savedKey === undefined) {
        delete process.env.KLAVIYO_API_KEY
      } else {
        process.env.KLAVIYO_API_KEY = savedKey
      }
    })

    const RUN_EVENTS = Object.values(StandingOrderEvents).filter((event) => event !== StandingOrderEvents.NotStarted)
    it.each(RUN_EVENTS)("logs no email, company or card digits for %s", async (event) => {
      delete process.env.KLAVIYO_API_KEY
      const debug = jest.fn()
      for (const notice of buildStandingOrderNotices(input({ event, reason: "The card was declined." }))) {
        await dispatchKlaviyoEvent(notice, { debug })
      }
      const logged = debug.mock.calls.map(([line]) => String(line)).join("\n")
      expect(logged).toContain("Standing Order")
      expect(logged).not.toContain("@")
      expect(logged).not.toContain("4242")
      expect(logged).not.toContain("Test Cafe")
    })
  })
})

describe("buildNotStartedNotice", () => {
  it("tells only the owner, once per order, with the order and the reason code", () => {
    expect(buildNotStartedNotice({ orderId: "order_1", reason: "no_saved_card", notifyEmail: NOTIFY })).toEqual({
      metricName: "Standing Order Not Started",
      profile: { email: NOTIFY },
      properties: { OrderId: "order_1", Reason: "no_saved_card", Audience: "internal" },
      uniqueId: "not_started:order_1",
    })
  })
})
