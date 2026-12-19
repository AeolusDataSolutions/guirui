import { ChitChatsClient, type FetchFn } from "../client"
import { config, TOKEN } from "./fixtures"

type Call = { url: string; init: RequestInit }

const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers,
  })

function setup(responses: (Response | Error)[]) {
  const calls: Call[] = []
  const sleeps: number[] = []
  const fetchFn: FetchFn = async (url, init) => {
    calls.push({ url, init })
    const next = responses.shift()
    if (!next) {
      throw new Error("no more responses")
    }
    if (next instanceof Error) {
      throw next
    }
    return next
  }
  const client = new ChitChatsClient(config(), {
    fetch: fetchFn,
    sleep: async (ms) => {
      sleeps.push(ms)
    },
  })
  return { client, calls, sleeps }
}

const shipmentBody = { shipment: { id: "s1", status: "unpaid", rates: [{ postage_type: "a", payment_amount: "1.00" }] } }

describe("ChitChatsClient", () => {
  it("sends the raw token with no Bearer prefix and JSON", async () => {
    const { client, calls } = setup([reply(201, shipmentBody)])
    const result = await client.createShipment({ name: "x" } as never)
    expect(result.id).toBe("s1")
    expect(calls[0].url).toBe("https://fake.test/api/v1/clients/42/shipments")
    expect(calls[0].init.method).toBe("POST")
    const headers = calls[0].init.headers as Record<string, string>
    expect(headers.Authorization).toBe(TOKEN)
    expect(headers["Content-Type"]).toBe("application/json; charset=utf-8")
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ name: "x" })
  })

  it("covers get, delete, buy and refund", async () => {
    const { client, calls } = setup([reply(200, shipmentBody), reply(204), reply(200, {}), reply(200, {})])
    await client.getShipment("s 1")
    await client.deleteShipment("s1")
    await client.buy("s1", "usps_ground")
    await client.refund("s1")
    expect(calls.map((c) => `${c.init.method} ${c.url.replace(/.*clients\/42/, "")}`)).toEqual([
      "GET /shipments/s%201",
      "DELETE /shipments/s1",
      "PATCH /shipments/s1/buy",
      "PATCH /shipments/s1/refund",
    ])
    expect(JSON.parse(String(calls[2].init.body))).toEqual({ postage_type: "usps_ground" })
    expect(calls[3].init.body).toBeUndefined()
  })

  it("turns an API error into a Medusa error with the Chit Chats message", async () => {
    const { client } = setup([reply(400, { error: { message: "Not enough credit" } })])
    await expect(client.buy("s1", "x")).rejects.toMatchObject({
      type: "invalid_data",
      message: "Chit Chats: Not enough credit",
    })
  })

  it("survives an HTML 5xx body and never retries a PATCH", async () => {
    const { client, calls } = setup([reply(502, "<html>Bad gateway</html>"), reply(200, {})])
    await expect(client.buy("s1", "x")).rejects.toThrow("Chit Chats: HTTP 502")
    expect(calls).toHaveLength(1)
  })

  it("retries GET on 429 using Retry-After, then succeeds", async () => {
    const { client, calls, sleeps } = setup([
      reply(429, { error: { message: "slow down" } }, { "retry-after": "2" }),
      reply(200, shipmentBody),
    ])
    await expect(client.getShipment("s1")).resolves.toMatchObject({ id: "s1" })
    expect(calls).toHaveLength(2)
    expect(sleeps).toEqual([2000])
  })

  it("gives up GET after three attempts", async () => {
    const { client, calls } = setup([reply(500, "x"), reply(500, "x"), reply(500, "x")])
    await expect(client.getShipment("s1")).rejects.toThrow(/HTTP 500/)
    expect(calls).toHaveLength(3)
  })

  it("does not retry a 404 GET", async () => {
    const { client, calls } = setup([reply(404, { error: { message: "Shipment not found" } })])
    await expect(client.getShipment("s1")).rejects.toMatchObject({ type: "not_found" })
    expect(calls).toHaveLength(1)
  })

  it("does not retry a POST that failed on the network", async () => {
    const { client, calls } = setup([new Error(`connect ECONNREFUSED ${TOKEN}`)])
    const failure = await client.createShipment({} as never).catch((e) => e)
    expect(failure.message).toBe("Chit Chats could not be reached.")
    expect(calls).toHaveLength(1)
  })

  it("never puts the token in an error message", async () => {
    const { client } = setup([reply(400, { error: { message: `bad token ${TOKEN}` } })])
    const failure = await client.refund("s1").catch((e) => e)
    expect(failure.message).not.toContain(TOKEN)
    expect(failure.message).toContain("[redacted]")
  })

  it("refuses to be built without credentials", () => {
    expect(() => new ChitChatsClient(config({ enabled: false }))).toThrow(/not configured/)
  })
})
