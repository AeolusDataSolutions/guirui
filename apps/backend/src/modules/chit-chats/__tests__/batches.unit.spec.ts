import {
  addToOpenBatch,
  buildBatchBoard,
  cleanShipmentIds,
  createBatchWith,
  defaultBatchDescription,
  deleteEmptyBatch,
  removeFromOpenBatch,
  type BatchClient,
} from "../batches"
import type { ChitChatsBatch, ChitChatsShipment } from "../types"
import { config, shipment } from "./fixtures"

const batch = (overrides: Partial<ChitChatsBatch> = {}): ChitChatsBatch => ({
  id: "77",
  status: "pending",
  description: "Medusa 2026-12-20",
  created_at: "2026-12-20T05:00:00Z",
  label_pdf_url: "https://label.test/batch-77.pdf",
  ...overrides,
})

const ready = (id: string, overrides: Partial<ChitChatsShipment> = {}) =>
  shipment({ id, status: "ready", order_id: `order_${id}`, ...overrides })

function fakeClient(state: { shipments: ChitChatsShipment[]; batches: ChitChatsBatch[] }) {
  const calls: string[] = []
  const client: BatchClient = {
    listShipments: jest.fn(async (filter = {}) => {
      calls.push(`list shipments ${JSON.stringify(filter)}`)
      return state.shipments.filter(
        (entry) =>
          (!filter.status || entry.status === filter.status) &&
          (!filter.batch_id || entry.batch_id === filter.batch_id),
      )
    }),
    listBatches: jest.fn(async (status?: string) =>
      state.batches.filter((entry) => !status || entry.status === status),
    ),
    getBatch: jest.fn(async (id: string) => {
      const found = state.batches.find((entry) => entry.id === id)
      if (!found) {
        throw new Error("not found")
      }
      return found
    }),
    createBatch: jest.fn(async (description: string) => {
      calls.push(`create ${description}`)
      const created = batch({ id: "88", description })
      state.batches.push(created)
      return created
    }),
    deleteBatch: jest.fn(async (id: string) => {
      calls.push(`delete ${id}`)
      state.batches = state.batches.filter((entry) => entry.id !== id)
    }),
    addToBatch: jest.fn(async (id: string, ids: readonly string[]) => {
      calls.push(`add ${id} ${ids.join(",")}`)
    }),
    removeFromBatch: jest.fn(async (ids: readonly string[]) => {
      calls.push(`remove ${ids.join(",")}`)
    }),
  }
  return { client, calls }
}

const describeOrders = async (ids: string[]) =>
  new Map(ids.filter((id) => id !== "order_gone").map((id) => [id, { id, code: `GR-${id.slice(6)}` }]))

describe("buildBatchBoard", () => {
  it("is empty and off when Chit Chats is not set up", async () => {
    const board = await buildBatchBoard({
      config: config({ enabled: false }),
      client: null,
      describeOrders,
    })
    expect(board).toEqual({ enabled: false, mode: "sandbox", unbatched: [], batches: [] })
  })

  it("lists parcels with postage outside batches, and open batches with their parcels", async () => {
    const { client } = fakeClient({
      shipments: [
        ready("A1", { carrier: "UPS", carrier_tracking_code: "1Z", purchase_amount: "9.35" }),
        ready("A2", { batch_id: "77" }),
        ready("A3", { order_id: "manual-123", to_name: "Pat" }),
        ready("A4", { order_id: "order_gone" }),
        shipment({ id: "U1", status: "unpaid" }),
      ],
      batches: [
        batch(),
        batch({ id: "70", status: "ready", created_at: "2026-12-19T00:00:00Z" }),
        batch({ id: "60", status: "received" }),
      ],
    })
    const board = await buildBatchBoard({ config: config(), client, describeOrders })
    expect(board.unbatched.map((entry) => entry.shipment_id)).toEqual(["A1", "A3", "A4"])
    expect(board.unbatched[0]).toMatchObject({
      order_id: "order_A1",
      order_code: "GR-A1",
      carrier: "UPS",
      tracking_number: "1Z",
      amount_cad: "9.35",
    })
    expect(board.unbatched[1]).toMatchObject({ order_id: null, order_code: null, to_name: "Pat" })
    expect(board.unbatched[2]).toMatchObject({ order_id: null, order_code: null })
    expect(board.batches.map((entry) => [entry.id, entry.editable])).toEqual([
      ["77", true],
      ["70", true],
    ])
    expect(board.batches[0].shipments.map((entry) => entry.shipment_id)).toEqual(["A2"])
    expect(board.batches[1].shipments).toEqual([])
  })
})

describe("cleanShipmentIds", () => {
  it("trims and removes duplicates", () => {
    expect(cleanShipmentIds([" A1", "A1", "A2", ""])).toEqual(["A1", "A2"])
  })

  it("refuses an empty or oversized list", () => {
    expect(() => cleanShipmentIds([" "])).toThrow("Choose at least one parcel.")
    expect(() => cleanShipmentIds(Array.from({ length: 201 }, (_, i) => `S${i}`))).toThrow(
      "at most 200",
    )
  })
})

describe("createBatchWith", () => {
  it("creates a batch and adds the parcels", async () => {
    const { client, calls } = fakeClient({ shipments: [ready("A1"), ready("A2")], batches: [] })
    const created = await createBatchWith(client, ["A1", "A2"], " Monday drop-off ")
    expect(created.id).toBe("88")
    expect(calls.filter((call) => !call.startsWith("list"))).toEqual([
      "create Monday drop-off",
      "add 88 A1,A2",
    ])
  })

  it("names the batch by date when no note is given", async () => {
    expect(defaultBatchDescription(new Date("2026-12-20T05:00:00Z"))).toBe("Medusa 2026-12-20")
    const { client, calls } = fakeClient({ shipments: [ready("A1")], batches: [] })
    await createBatchWith(client, ["A1"])
    expect(calls.some((call) => /^create Medusa \d{4}-\d{2}-\d{2}$/.test(call))).toBe(true)
  })

  it("refuses parcels without postage or already in a batch, before creating anything", async () => {
    const { client, calls } = fakeClient({
      shipments: [ready("A1", { batch_id: "77" }), shipment({ id: "U1", status: "unpaid" })],
      batches: [batch()],
    })
    await expect(createBatchWith(client, ["U1"])).rejects.toThrow("has no postage")
    await expect(createBatchWith(client, ["A1"])).rejects.toThrow("already in batch 77")
    expect(calls.some((call) => call.startsWith("create"))).toBe(false)
  })

  it("deletes the new batch again if adding the parcels fails", async () => {
    const { client, calls } = fakeClient({ shipments: [ready("A1")], batches: [] })
    ;(client.addToBatch as jest.Mock).mockRejectedValueOnce(new Error("Chit Chats: nope"))
    await expect(createBatchWith(client, ["A1"])).rejects.toThrow("nope")
    expect(calls).toContain("delete 88")
  })
})

describe("changing a batch", () => {
  it("adds to pending and ready batches, not received ones", async () => {
    const { client, calls } = fakeClient({
      shipments: [ready("A1"), ready("A2")],
      batches: [batch(), batch({ id: "70", status: "ready" }), batch({ id: "60", status: "received" })],
    })
    await addToOpenBatch(client, "77", ["A1"])
    await addToOpenBatch(client, "70", ["A2"])
    expect(calls).toEqual(expect.arrayContaining(["add 77 A1", "add 70 A2"]))
    await expect(addToOpenBatch(client, "60", ["A1"])).rejects.toThrow("can no longer be changed")
  })

  it("removes only parcels that are in that batch", async () => {
    const { client, calls } = fakeClient({
      shipments: [ready("A1", { batch_id: "77" }), ready("A2")],
      batches: [batch()],
    })
    await expect(removeFromOpenBatch(client, "77", ["A2"])).rejects.toThrow("not in batch 77")
    await removeFromOpenBatch(client, "77", ["A1"])
    expect(calls).toContain("remove A1")
  })

  it("deletes a batch only when it is empty", async () => {
    const { client, calls } = fakeClient({
      shipments: [ready("A1", { batch_id: "77" })],
      batches: [batch(), batch({ id: "78" })],
    })
    await expect(deleteEmptyBatch(client, "77")).rejects.toThrow("still has 1 parcel")
    await deleteEmptyBatch(client, "78")
    expect(calls).toEqual(expect.arrayContaining(["delete 78"]))
    expect(calls).not.toContain("delete 77")
  })
})
