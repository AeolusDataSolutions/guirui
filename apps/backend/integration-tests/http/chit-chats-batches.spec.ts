import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../utils/admin"
import {
  FAKE_CLIENT_ID,
  FAKE_TOKEN,
  startFakeChitChats,
  type FakeChitChats,
} from "../utils/fake-chit-chats"

jest.setTimeout(180 * 1000)

const CHIT_CHATS_ENV = [
  "CHIT_CHATS_CLIENT_ID",
  "CHIT_CHATS_API_TOKEN",
  "CHIT_CHATS_MODE",
  "CHIT_CHATS_BASE_URL",
] as const

let fake: FakeChitChats
const savedEnv = new Map<string, string | undefined>()

beforeAll(async () => {
  fake = await startFakeChitChats()
  for (const key of CHIT_CHATS_ENV) {
    savedEnv.set(key, process.env[key])
  }
  process.env.CHIT_CHATS_CLIENT_ID = FAKE_CLIENT_ID
  process.env.CHIT_CHATS_API_TOKEN = FAKE_TOKEN
  process.env.CHIT_CHATS_MODE = "sandbox"
  process.env.CHIT_CHATS_BASE_URL = fake.url
})

afterAll(async () => {
  await fake.close()
  for (const [key, value] of savedEnv) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
})

/** A parcel with postage bought, as Chit Chats would hold it. */
function parcel(id: string, overrides: Record<string, unknown> = {}) {
  fake.shipments.set(id, {
    id,
    status: "ready",
    order_id: "manual-1",
    to_name: `Buyer ${id}`,
    batch_id: null,
    carrier: "FakePost",
    carrier_tracking_code: `TRACK${id}`,
    purchase_amount: "9.35",
    postage_label_pdf_url: `https://label.example.test/${id}.pdf`,
    ...overrides,
  })
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const board = async () =>
      (await api.get("/admin/chit-chats/batches", adminHeaders)).data.chit_chats

    const rejection = (request: Promise<unknown>) =>
      request.then(
        () => {
          throw new Error("Expected the request to be refused")
        },
        (error) => error.response as { status: number; data: { message: string } },
      )

    beforeAll(async () => {
      await createAdminUser(adminHeaders, getContainer())
    })

    beforeEach(() => {
      fake.shipments.clear()
      fake.batches.clear()
    })

    it("needs an admin", async () => {
      const response = await rejection(api.get("/admin/chit-chats/batches"))
      expect(response.status).toBe(401)
    })

    it("groups parcels into a batch, adds, takes out and deletes", async () => {
      parcel("P1")
      parcel("P2", { order_id: "order_DOESNOTEXIST" })
      parcel("P3")
      parcel("U1", { status: "unpaid" })

      const before = await board()
      expect(before.enabled).toBe(true)
      expect(before.mode).toBe("sandbox")
      expect(before.batches).toEqual([])
      expect(before.unbatched.map((entry) => entry.shipment_id).sort()).toEqual(["P1", "P2", "P3"])
      const p2 = before.unbatched.find((entry) => entry.shipment_id === "P2")
      expect(p2).toMatchObject({ order_id: null, order_code: null, to_name: "Buyer P2" })

      const created = await api.post(
        "/admin/chit-chats/batches",
        { shipment_ids: ["P1", "P2"], description: "Monday drop-off" },
        adminHeaders,
      )
      expect(created.status).toBe(201)
      const batchId = created.data.batch.id
      expect(fake.batches.get(Number(batchId))?.description).toBe("Monday drop-off")

      let now = await board()
      expect(now.unbatched.map((entry) => entry.shipment_id)).toEqual(["P3"])
      expect(now.batches).toHaveLength(1)
      expect(now.batches[0]).toMatchObject({
        id: batchId,
        status: "ready",
        editable: true,
        label_pdf_url: `https://label.example.test/batch-${batchId}.pdf`,
      })
      expect(now.batches[0].shipments.map((entry) => entry.shipment_id).sort()).toEqual(["P1", "P2"])

      await api.post(`/admin/chit-chats/batches/${batchId}/shipments`, { shipment_ids: ["P3"] }, adminHeaders)
      now = await board()
      expect(now.unbatched).toEqual([])
      expect(now.batches[0].shipments).toHaveLength(3)

      const stillFull = await rejection(api.delete(`/admin/chit-chats/batches/${batchId}`, adminHeaders))
      expect(stillFull.status).toBe(400)
      expect(stillFull.data.message).toContain("still has 3 parcel")

      await api.post(
        `/admin/chit-chats/batches/${batchId}/remove`,
        { shipment_ids: ["P1", "P2", "P3"] },
        adminHeaders,
      )
      expect((await board()).unbatched).toHaveLength(3)

      await api.delete(`/admin/chit-chats/batches/${batchId}`, adminHeaders)
      expect(fake.batches.size).toBe(0)
      expect((await board()).batches).toEqual([])
    })

    it("refuses parcels without postage or already in a batch, and bad bodies", async () => {
      parcel("P1")
      parcel("U1", { status: "unpaid" })
      const created = await api.post("/admin/chit-chats/batches", { shipment_ids: ["P1"] }, adminHeaders)
      const batchId = created.data.batch.id

      const unpaid = await rejection(
        api.post("/admin/chit-chats/batches", { shipment_ids: ["U1"] }, adminHeaders),
      )
      expect(unpaid.status).toBe(400)
      expect(unpaid.data.message).toContain("has no postage")

      const twice = await rejection(
        api.post("/admin/chit-chats/batches", { shipment_ids: ["P1"] }, adminHeaders),
      )
      expect(twice.status).toBe(400)
      expect(twice.data.message).toContain(`already in batch ${batchId}`)

      const empty = await rejection(api.post("/admin/chit-chats/batches", { shipment_ids: [] }, adminHeaders))
      expect(empty.status).toBe(400)

      const outsider = await rejection(
        api.post(`/admin/chit-chats/batches/${batchId}/remove`, { shipment_ids: ["U1"] }, adminHeaders),
      )
      expect(outsider.status).toBe(400)
      expect(outsider.data.message).toContain("is not in batch")

      // No stray batches were created by the refused requests.
      expect(fake.batches.size).toBe(1)
    })

    it("will not change a batch that Chit Chats has received", async () => {
      parcel("P1")
      parcel("P2")
      const created = await api.post("/admin/chit-chats/batches", { shipment_ids: ["P1"] }, adminHeaders)
      const batchId = created.data.batch.id
      const stored = fake.batches.get(Number(batchId))
      if (stored) {
        stored.status = "received"
      }
      const response = await rejection(
        api.post(`/admin/chit-chats/batches/${batchId}/shipments`, { shipment_ids: ["P2"] }, adminHeaders),
      )
      expect(response.status).toBe(400)
      expect(response.data.message).toContain("can no longer be changed")
      // Received batches are done, so the page no longer lists them.
      expect((await board()).batches).toEqual([])
    })

    it("keeps other product metadata when the customs value is saved and cleared", async () => {
      const { product } = (
        await api.post(
          "/admin/products",
          {
            title: "Customs value test",
            status: "draft",
            options: [{ title: "Size", values: ["30 g"] }],
            variants: [{ title: "30 g", options: { Size: "30 g" }, prices: [] }],
            metadata: { keep_me: "yes" },
          },
          adminHeaders,
        )
      ).data

      const saved = (
        await api.post(
          `/admin/products/${product.id}`,
          { metadata: { keep_me: "yes", customs_value: { usd: 5, cad: 7 } } },
          adminHeaders,
        )
      ).data.product
      expect(saved.metadata).toMatchObject({ keep_me: "yes", customs_value: { usd: 5, cad: 7 } })

      const cleared = (
        await api.post(
          `/admin/products/${product.id}`,
          { metadata: { keep_me: "yes", customs_value: "" } },
          adminHeaders,
        )
      ).data.product
      expect(cleared.metadata.keep_me).toBe("yes")
      expect(cleared.metadata.customs_value ?? "").toBe("")
    })
  },
})
