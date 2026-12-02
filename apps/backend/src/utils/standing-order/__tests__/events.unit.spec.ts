import { StandingOrderEvents } from "../event-names"
import { buildStandingOrderNotices, type NoticeInput } from "../events"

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
  run: { id: "sorun_1", ship_on: "2027-01-12", attempt: 1, retry_on: null, told_amount: 365.85 },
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
    expect(notice.uniqueId).toBe("standing_order.reminder:sorun_1")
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
    const notices = buildStandingOrderNotices(input({ event, reason: "The card was declined." }))
    expect(notices.map(({ metricName, profile }) => [metricName, profile.email])).toEqual([
      [metric, "ada@cafe.example.com"],
      [metric, NOTIFY],
    ])
    expect(notices[0].properties.Reason).toBe("The card was declined.")
    expect(notices[1].properties).toMatchObject({
      Reason: "The card was declined.",
      Audience: "internal",
      BuyerEmail: "ada@cafe.example.com",
      CompanyName: "Test Cafe",
    })
    expect(notices[0].properties).not.toHaveProperty("Audience")
    expect(new Set(notices.map(({ uniqueId }) => uniqueId)).size).toBe(2)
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

  it("keeps the same key when the same event is built again", () => {
    expect(buildStandingOrderNotices(input())[0].uniqueId).toBe(buildStandingOrderNotices(input())[0].uniqueId)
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
    expect(notice.properties).not.toHaveProperty("CardBrand")
    expect(notice.properties).not.toHaveProperty("CardLast4")
    expect(notice.properties.Items).toEqual([{ ProductTitle: "Ceremonial", Quantity: 2 }])
  })

  it("sends nothing to the buyer without an email, and still tells the owner", () => {
    const notices = buildStandingOrderNotices(
      input({ event: StandingOrderEvents.Held, buyer: { email: null } }),
    )
    expect(notices.map(({ profile }) => profile.email)).toEqual([NOTIFY])
    expect(buildStandingOrderNotices(input({ buyer: { email: null } }))).toEqual([])
  })
})
