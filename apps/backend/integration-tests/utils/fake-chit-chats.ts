import { createServer, type IncomingMessage, type Server } from "node:http"
import type { AddressInfo } from "node:net"

export const FAKE_CLIENT_ID = "900001"
export const FAKE_TOKEN = "fake-token-for-tests"

type Json = Record<string, any>

export type FakeShipment = Json & { id: string; status: string; order_id: string }

export type FakeBatch = Json & { id: number; status: string; description: string }

export type FakeChitChats = {
  url: string
  shipments: Map<string, FakeShipment>
  batches: Map<number, FakeBatch>
  /** Every request as "METHOD /path", in order. */
  requests: string[]
  /** How many times a given request line was seen. */
  count: (line: string) => number
  /** Makes the next buy fail with this status and message. */
  failNextBuy: (status: number, message: string) => void
  /** Makes the next refund fail with this status and message. */
  failNextRefund: (status: number, message: string) => void
  /** Makes the next buy end in postage_purchase_failed. */
  failNextPurchase: () => void
  /** Changes a rate of a stored shipment, as if the carrier repriced it. */
  reprice: (shipmentId: string, postageType: string, amount: string) => void
  /** Delays the buy answer, to let a second request overlap. */
  delayBuy: (ms: number) => void
  close: () => Promise<void>
}

const RATES = [
  { postage_type: "usps_ground", postage_description: "USPS Ground", delivery_time_description: "4-6 days", tracking_type_description: "Full tracking", payment_amount: "14.80", postage_fee: "14.80", tariff_fee: null },
  { postage_type: "ups_ground", postage_description: "UPS Ground", delivery_time_description: "3-5 days", tracking_type_description: "Full tracking", payment_amount: "9.35", postage_fee: "9.35", tariff_fee: "1.10" },
]

const readBody = async (req: IncomingMessage): Promise<Json> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(chunk as Buffer)
  }
  const text = Buffer.concat(chunks).toString("utf8")
  return text ? JSON.parse(text) : {}
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A local stand-in for the Chit Chats API. Never talks to the internet. */
export async function startFakeChitChats(): Promise<FakeChitChats> {
  const shipments = new Map<string, FakeShipment>()
  const batches = new Map<number, FakeBatch>()
  const requests: string[] = []
  let sequence = 0
  let batchSequence = 100
  let nextBuyFailure: { status: number; message: string } | null = null
  let nextRefundFailure: { status: number; message: string } | null = null
  let nextPurchaseFails = false
  let buyDelayMs = 0

  const server: Server = createServer(async (req, res) => {
    const send = (status: number, body?: Json) => {
      res.writeHead(status, { "Content-Type": "application/json" })
      res.end(body === undefined ? undefined : JSON.stringify(body))
    }
    const url = new URL(req.url ?? "/", "http://fake")
    const match = url.pathname.match(/^\/api\/v1\/clients\/(\d+)(\/.*)$/)
    const path = match?.[2] ?? ""
    requests.push(`${req.method} ${path}`)
    if (req.headers.authorization !== FAKE_TOKEN || match?.[1] !== FAKE_CLIENT_ID) {
      return send(401, { error: { message: "Invalid credentials" } })
    }
    const body = req.method === "GET" || req.method === "DELETE" ? {} : await readBody(req)

    if (req.method === "POST" && path === "/shipments") {
      sequence += 1
      const shipment: FakeShipment = {
        id: `FAKE${sequence}`,
        status: "unpaid",
        order_id: body.order_id,
        line_items: body.line_items,
        rates: RATES.map((rate) => ({ ...rate })),
        carrier: null,
        carrier_tracking_code: null,
        tracking_url: null,
        purchase_amount: null,
        postage_label_pdf_url: null,
        batch_id: null,
        to_name: body.name,
        payload: body,
      }
      shipments.set(shipment.id, shipment)
      return send(201, { shipment })
    }

    if (req.method === "GET" && path === "/shipments") {
      const status = url.searchParams.get("status")
      const batchId = url.searchParams.get("batch_id")
      const list = [...shipments.values()].filter(
        (entry) =>
          (!status || entry.status === status) &&
          (!batchId || String(entry.batch_id ?? "") === batchId),
      )
      return send(200, list as never)
    }
    if (req.method === "PATCH" && path === "/shipments/add_to_batch") {
      const batch = batches.get(Number(body.batch_id))
      if (!batch) {
        return send(404, { error: { message: "Batch not found" } })
      }
      for (const shipmentId of body.shipment_ids ?? []) {
        const entry = shipments.get(shipmentId)
        if (!entry) {
          return send(404, { error: { message: "Shipment not found" } })
        }
        entry.batch_id = batch.id
      }
      // Like the real API: a batch with parcels reads as ready.
      batch.status = "ready"
      return send(200, {})
    }
    if (req.method === "PATCH" && path === "/shipments/remove_from_batch") {
      for (const shipmentId of body.shipment_ids ?? []) {
        const entry = shipments.get(shipmentId)
        if (entry) {
          entry.batch_id = null
        }
      }
      return send(200, {})
    }
    if (path === "/batches" && req.method === "GET") {
      const status = url.searchParams.get("status")
      return send(200, [...batches.values()].filter((entry) => !status || entry.status === status) as never)
    }
    if (path === "/batches" && req.method === "POST") {
      batchSequence += 1
      const batch: FakeBatch = {
        id: batchSequence,
        description: body.description,
        status: "pending",
        created_at: new Date(Date.now() + batchSequence).toISOString(),
        label_png_url: `https://label.example.test/batch-${batchSequence}.png`,
        label_zpl_url: `https://label.example.test/batch-${batchSequence}.zpl`,
        label_pdf_url: `https://label.example.test/batch-${batchSequence}.pdf`,
      }
      batches.set(batch.id, batch)
      // Like the real API: the new batch is named only in the Location header.
      res.writeHead(201, { Location: `${url.origin}/api/v1/clients/${FAKE_CLIENT_ID}/batches/${batch.id}` })
      return res.end()
    }
    const [, batchKey] = path.match(/^\/batches\/(\d+)$/) ?? []
    if (batchKey) {
      const batch = batches.get(Number(batchKey))
      if (!batch) {
        return send(404, { error: { message: "Batch not found" } })
      }
      if (req.method === "GET") {
        return send(200, { batch })
      }
      if (req.method === "DELETE") {
        if ([...shipments.values()].some((entry) => entry.batch_id === batch.id)) {
          return send(422, { error: { message: "Batch is not empty" } })
        }
        batches.delete(batch.id)
        return send(204)
      }
    }

    const [, id, action] = path.match(/^\/shipments\/([^/]+)(\/[a-z]+)?$/) ?? []
    const shipment = id ? shipments.get(id) : undefined
    if (!shipment) {
      return send(404, { error: { message: "Shipment not found" } })
    }

    if (req.method === "GET" && !action) {
      // A purchase in flight becomes ready on the next read.
      if (shipment.status === "postage_requested") {
        shipment.status = "ready"
        shipment.carrier = "FakePost"
        shipment.carrier_tracking_code = `TRACK${shipment.id}`
        shipment.tracking_url = `https://track.example.test/${shipment.id}`
        shipment.postage_label_pdf_url = `https://label.example.test/${shipment.id}.pdf`
      }
      return send(200, { shipment })
    }
    if (req.method === "DELETE" && !action) {
      shipments.delete(id)
      return send(204)
    }
    if (req.method === "PATCH" && action === "/buy") {
      if (buyDelayMs) {
        await sleep(buyDelayMs)
      }
      if (nextBuyFailure) {
        const failure = nextBuyFailure
        nextBuyFailure = null
        return send(failure.status, { error: { message: failure.message } })
      }
      const rate = shipment.rates.find((entry: Json) => entry.postage_type === body.postage_type)
      if (!rate || !["unpaid", "incomplete"].includes(shipment.status)) {
        return send(400, { error: { message: "Cannot buy this shipment" } })
      }
      shipment.purchase_amount = rate.payment_amount
      shipment.postage_type = body.postage_type
      shipment.status = nextPurchaseFails ? "postage_purchase_failed" : "postage_requested"
      nextPurchaseFails = false
      return send(200, { shipment })
    }
    if (req.method === "PATCH" && action === "/refund") {
      if (nextRefundFailure) {
        const failure = nextRefundFailure
        nextRefundFailure = null
        return send(failure.status, { error: { message: failure.message } })
      }
      shipment.status = "refund_requested"
      return send(200, { shipment })
    }
    return send(404, { error: { message: "Unknown route" } })
  })

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address() as AddressInfo

  return {
    url: `http://127.0.0.1:${port}`,
    shipments,
    batches,
    requests,
    count: (line) => requests.filter((entry) => entry === line).length,
    failNextBuy: (status, message) => {
      nextBuyFailure = { status, message }
    },
    failNextRefund: (status, message) => {
      nextRefundFailure = { status, message }
    },
    failNextPurchase: () => {
      nextPurchaseFails = true
    },
    reprice: (shipmentId, postageType, amount) => {
      const rate = shipments.get(shipmentId)?.rates.find((entry: Json) => entry.postage_type === postageType)
      if (rate) {
        rate.payment_amount = amount
      }
    },
    delayBuy: (ms) => {
      buyDelayMs = ms
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections?.()
        server.close(() => resolve())
      }),
  }
}
