import { buildOrderHelpRequestedEvent } from "../order-help-event"

const SECRET = "y".repeat(32)
const ENV_KEYS = ["ORDER_LINK_SECRET", "STOREFRONT_URL"] as const
const savedEnv: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key]
  }
  process.env.ORDER_LINK_SECRET = SECRET
  process.env.STOREFRONT_URL = "https://shop.example.com"
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = savedEnv[key]
    }
  }
})

const order = {
  id: "order_1",
  display_id: 1042,
  email: "ada@example.com",
  currency_code: "usd",
  shipping_address: { first_name: "Ada", last_name: "Lovelace", country_code: "us" },
  items: [],
}

const request = { id: "ohr_1", reason: "damaged" as const, note: "Tin arrived dented" }

describe("buildOrderHelpRequestedEvent", () => {
  it("names the metric and sets a deterministic unique id", () => {
    const event = buildOrderHelpRequestedEvent({
      request,
      order,
      itemNames: ["01 Mist"],
      photoCount: 2,
    })
    expect(event.metricName).toBe("Requested Order Help")
    expect(event.uniqueId).toBe("order-help-ohr_1")
  })

  it("sends the help request properties with the contract keys", () => {
    const event = buildOrderHelpRequestedEvent({
      request,
      order,
      itemNames: ["01 Mist", "Whisk"],
      photoCount: 2,
    })
    expect(event.properties).toMatchObject({
      Reference: "ohr_1",
      Reason: "damaged",
      Note: "Tin arrived dented",
      ItemNames: ["01 Mist", "Whisk"],
      PhotoCount: 2,
      OrderId: "order_1",
      OrderNumber: "#1042",
      Currency: "usd",
      CountryCode: "us",
    })
  })

  it("includes a signed HelpURL with the common order properties", () => {
    const event = buildOrderHelpRequestedEvent({
      request,
      order,
      itemNames: [],
      photoCount: 0,
    })
    expect(event.properties.HelpURL).toMatch(
      /^https:\/\/shop\.example\.com\/us\/order\/help\/[A-Za-z0-9_-]+$/
    )
  })

  it("keeps a zero photo count and an empty item list", () => {
    const event = buildOrderHelpRequestedEvent({
      request,
      order,
      itemNames: [],
      photoCount: 0,
    })
    expect(event.properties.PhotoCount).toBe(0)
    expect(event.properties.ItemNames).toEqual([])
  })

  it("uses the order email as the profile and leaves the note out of the profile", () => {
    const event = buildOrderHelpRequestedEvent({
      request,
      order,
      itemNames: [],
      photoCount: 0,
    })
    expect(event.profile.email).toBe("ada@example.com")
    expect(event.profile).not.toHaveProperty("note")
  })

  it("omits HelpURL when the link secret is missing, without failing", () => {
    delete process.env.ORDER_LINK_SECRET
    const event = buildOrderHelpRequestedEvent({
      request,
      order,
      itemNames: [],
      photoCount: 0,
    })
    expect(event.properties).not.toHaveProperty("HelpURL")
    expect(event.properties.Reference).toBe("ohr_1")
  })
})
