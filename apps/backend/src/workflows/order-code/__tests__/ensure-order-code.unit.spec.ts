import { ensureOrderCode } from "../ensure-order-code"

type Row = { id: string; code: string; order_id: string }

function uniqueViolation(): Error {
  return Object.assign(new Error('duplicate key value violates unique constraint "x"'), {
    code: "23505",
  })
}

function makeContainer(opts: { failLink?: boolean } = {}) {
  const rows: Row[] = []
  const links: unknown[] = []
  let n = 0
  const service = {
    listOrderCodes: jest.fn(async (filters: Partial<Row>) =>
      rows.filter((r) => Object.entries(filters).every(([k, v]) => (r as any)[k] === v)),
    ),
    createOrderCodes: jest.fn(async (data: { code: string; order_id: string }) => {
      if (rows.some((r) => r.code === data.code || r.order_id === data.order_id)) {
        throw uniqueViolation()
      }
      const row = { id: `ordcode_${++n}`, ...data }
      rows.push(row)
      return row
    }),
    deleteOrderCodes: jest.fn(async (id: string) => {
      const i = rows.findIndex((r) => r.id === id)
      if (i >= 0) rows.splice(i, 1)
    }),
  }
  const link = {
    list: jest.fn(async (l: unknown) => links.filter((x) => JSON.stringify(x) === JSON.stringify(l))),
    create: jest.fn(async (l: unknown) => {
      if (opts.failLink) throw new Error("link down")
      // Like Medusa: one link per order, and repeating it is an error too.
      if (links.some((x: any) => x.order.order_id === (l as any).order.order_id)) {
        throw new Error("Cannot create multiple links between 'order' and 'orderCode'")
      }
      links.push(l)
    }),
  }
  const container = {
    resolve: (key: string) => (key === "link" ? link : service),
  } as any
  return { container, rows, links, service, link }
}

describe("ensureOrderCode", () => {
  it("creates a code and links it to the order", async () => {
    const { container, rows, links } = makeContainer()
    const result = await ensureOrderCode(container, "order_1", { generate: () => "GR-AAAAAA" })
    expect(result).toEqual({ code: "GR-AAAAAA", created: true, id: "ordcode_1" })
    expect(rows).toHaveLength(1)
    expect(links).toHaveLength(1)
  })

  it("is idempotent: a second call returns the same code and creates nothing", async () => {
    const { container, rows, service } = makeContainer()
    const first = await ensureOrderCode(container, "order_1", { generate: () => "GR-AAAAAA" })
    const second = await ensureOrderCode(container, "order_1", { generate: () => "GR-BBBBBB" })
    expect(second).toEqual({ code: first.code, created: false, id: first.id })
    expect(rows).toHaveLength(1)
    expect(service.createOrderCodes).toHaveBeenCalledTimes(1)
  })

  it("retries with a new code when the generated one collides", async () => {
    const { container, rows } = makeContainer()
    await ensureOrderCode(container, "order_1", { generate: () => "GR-AAAAAA" })
    const codes = ["GR-AAAAAA", "GR-AAAAAA", "GR-CCCCCC"]
    const result = await ensureOrderCode(container, "order_2", { generate: () => codes.shift()! })
    expect(result.code).toBe("GR-CCCCCC")
    expect(rows.map((r) => r.code).sort()).toEqual(["GR-AAAAAA", "GR-CCCCCC"])
  })

  it("gives up after the attempt limit", async () => {
    const { container } = makeContainer()
    await ensureOrderCode(container, "order_1", { generate: () => "GR-AAAAAA" })
    await expect(
      ensureOrderCode(container, "order_2", { generate: () => "GR-AAAAAA", attempts: 3 }),
    ).rejects.toThrow(/after 3 attempts/)
  })

  it("returns the existing code when another writer won the race for the same order", async () => {
    const { container, rows, service } = makeContainer()
    service.listOrderCodes
      .mockResolvedValueOnce([])
      .mockImplementation(async () => rows.filter((r) => r.order_id === "order_1"))
    rows.push({ id: "ordcode_x", code: "GR-WINNER", order_id: "order_1" })
    const result = await ensureOrderCode(container, "order_1", { generate: () => "GR-LOSER0" })
    expect(result).toEqual({ code: "GR-WINNER", created: false, id: "ordcode_x" })
  })

  it("links a code another writer has saved but not linked yet", async () => {
    const { container, rows, links, service } = makeContainer()
    rows.push({ id: "ordcode_x", code: "GR-WINNER", order_id: "order_1" })
    const result = await ensureOrderCode(container, "order_1")
    expect(result).toEqual({ code: "GR-WINNER", created: false, id: "ordcode_x" })
    expect(service.createOrderCodes).not.toHaveBeenCalled()
    expect(links).toEqual([
      { order: { order_id: "order_1" }, orderCode: { order_code_id: "ordcode_x" } },
    ])
  })

  it("keeps the code when another process links it first", async () => {
    const { container, rows, links, link } = makeContainer()
    link.create.mockImplementationOnce(async (l: unknown) => {
      links.push(l)
      throw new Error("Cannot create multiple links between 'order' and 'orderCode'")
    })
    const result = await ensureOrderCode(container, "order_1", { generate: () => "GR-AAAAAA" })
    expect(result.created).toBe(true)
    expect(rows).toHaveLength(1)
  })

  it("links the winner's code after losing the race to save one", async () => {
    const { container, rows, links, service } = makeContainer()
    service.listOrderCodes.mockResolvedValueOnce([])
    rows.push({ id: "ordcode_x", code: "GR-WINNER", order_id: "order_1" })
    await ensureOrderCode(container, "order_1", { generate: () => "GR-LOSER0" })
    expect(links).toEqual([
      { order: { order_id: "order_1" }, orderCode: { order_code_id: "ordcode_x" } },
    ])
  })

  it("does not swallow other errors", async () => {
    const { container, service } = makeContainer()
    service.createOrderCodes.mockRejectedValueOnce(new Error("db down"))
    await expect(ensureOrderCode(container, "order_1")).rejects.toThrow("db down")
  })

  it("removes the row again when linking fails", async () => {
    const { container, rows } = makeContainer({ failLink: true })
    await expect(ensureOrderCode(container, "order_1")).rejects.toThrow("link down")
    expect(rows).toHaveLength(0)
  })
})
