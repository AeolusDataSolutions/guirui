import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import { GET, POST } from "../route"
import { POST as UPDATE } from "../[id]/route"
import { POST as PAYOUT } from "../[id]/payouts/route"
import { GET as REPORT } from "../report/route"
import { GET as REPORT_CSV } from "../report.csv/route"
import { createAmbassadorWorkflow } from "../../../../workflows/ambassador/create-ambassador"
import { updateAmbassadorWorkflow } from "../../../../workflows/ambassador/update-ambassador"
import { recordAmbassadorPayoutWorkflow } from "../../../../workflows/ambassador/record-ambassador-payout"
import { loadAmbassadorReport } from "../../../../utils/ambassador-report"

jest.mock("../../../../workflows/ambassador/create-ambassador", () => ({
  createAmbassadorWorkflow: jest.fn(),
}))
jest.mock("../../../../workflows/ambassador/update-ambassador", () => ({
  updateAmbassadorWorkflow: jest.fn(),
}))
jest.mock("../../../../workflows/ambassador/record-ambassador-payout", () => ({
  recordAmbassadorPayoutWorkflow: jest.fn(),
}))
jest.mock("../../../../utils/ambassador-report", () => ({
  ...jest.requireActual("../../../../utils/ambassador-report"),
  loadAmbassadorReport: jest.fn(),
}))

const ambassador = {
  id: "amb_1",
  name: "Mei Qi",
  email: "meiqi@example.com",
  country: "US",
  code: "MEIQI15",
  promotion_id: "promo_1",
  payout_email: null,
  status: "active",
  notes: null,
  created_at: "2026-12-03T00:00:00.000Z",
  updated_at: "2026-12-03T00:00:00.000Z",
}

function response() {
  const res: Record<string, jest.Mock> = {}
  res.status = jest.fn(() => res)
  res.json = jest.fn(() => res)
  res.setHeader = jest.fn(() => res)
  res.send = jest.fn(() => res)
  return res
}

const asReq = <T>(req: unknown) => req as T
const asRes = <T>(res: unknown) => res as T

describe("GET /admin/ambassadors", () => {
  it("lists ambassadors with their promotion status and a default payout address", async () => {
    const listAndCountAmbassadors = jest.fn().mockResolvedValue([
      [ambassador, { ...ambassador, id: "amb_2", promotion_id: "promo_gone", payout_email: "pay@example.com" }],
      2,
    ])
    const graph = jest.fn().mockResolvedValue({ data: [{ id: "promo_1", status: "inactive" }] })
    const scope = {
      resolve: (key: string) =>
        key === AMBASSADOR_MODULE ? { listAndCountAmbassadors } : { graph },
    }
    const res = response()

    await GET(
      asReq<Parameters<typeof GET>[0]>({ scope, validatedQuery: { status: "active", limit: 10, offset: 0 } }),
      asRes<Parameters<typeof GET>[1]>(res)
    )

    expect(listAndCountAmbassadors).toHaveBeenCalledWith(
      { status: "active" },
      { order: { name: "ASC" }, take: 10, skip: 0 }
    )
    expect(graph).toHaveBeenCalledWith(
      expect.objectContaining({ entity: "promotion", filters: { id: ["promo_1", "promo_gone"] } })
    )
    const body = res.json.mock.calls[0][0]
    expect(body.count).toBe(2)
    expect(body.ambassadors[0]).toMatchObject({
      code: "MEIQI15",
      promotion_status: "inactive",
      payout_email: null,
      payout_to: "meiqi@example.com",
    })
    expect(body.ambassadors[1]).toMatchObject({ promotion_status: null, payout_to: "pay@example.com" })
  })

  it("does not query promotions when there are no ambassadors", async () => {
    const graph = jest.fn()
    const scope = {
      resolve: (key: string) =>
        key === AMBASSADOR_MODULE
          ? { listAndCountAmbassadors: jest.fn().mockResolvedValue([[], 0]) }
          : { graph },
    }
    const res = response()
    await GET(
      asReq<Parameters<typeof GET>[0]>({ scope, validatedQuery: { limit: 50, offset: 0 } }),
      asRes<Parameters<typeof GET>[1]>(res)
    )
    expect(graph).not.toHaveBeenCalled()
    expect(res.json.mock.calls[0][0]).toMatchObject({ ambassadors: [], count: 0 })
  })
})

describe("POST /admin/ambassadors", () => {
  it("runs the workflow with the validated body and answers 201", async () => {
    const run = jest.fn().mockResolvedValue({ result: ambassador })
    ;(createAmbassadorWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const body = { name: "Mei Qi", email: "meiqi@example.com", country: "US", code: "MEIQI15" }
    const res = response()

    await POST(
      asReq<Parameters<typeof POST>[0]>({ scope: {}, validatedBody: body }),
      asRes<Parameters<typeof POST>[1]>(res)
    )

    expect(run).toHaveBeenCalledWith({ input: body })
    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json.mock.calls[0][0].ambassador).toMatchObject({
      id: "amb_1",
      code: "MEIQI15",
      promotion_status: "active",
    })
  })

  it("lets a workflow refusal (duplicate code, missing campaign) surface", async () => {
    const run = jest.fn().mockRejectedValue(new Error("The code MEIQI15 already belongs to ambassador Mei Qi."))
    ;(createAmbassadorWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const res = response()
    await expect(
      POST(
        asReq<Parameters<typeof POST>[0]>({ scope: {}, validatedBody: {} }),
        asRes<Parameters<typeof POST>[1]>(res)
      )
    ).rejects.toThrow("already belongs")
    expect(res.status).not.toHaveBeenCalled()
  })
})

describe("POST /admin/ambassadors/:id", () => {
  it("updates through the workflow and returns the promotion status", async () => {
    const run = jest.fn().mockResolvedValue({ result: { ...ambassador, status: "ended" } })
    ;(updateAmbassadorWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const graph = jest.fn().mockResolvedValue({ data: [{ id: "promo_1", status: "inactive" }] })
    const scope = { resolve: (key: string) => (key === ContainerRegistrationKeys.QUERY ? { graph } : {}) }
    const res = response()

    await UPDATE(
      asReq<Parameters<typeof UPDATE>[0]>({ scope, params: { id: "amb_1" }, validatedBody: { status: "ended" } }),
      asRes<Parameters<typeof UPDATE>[1]>(res)
    )

    expect(run).toHaveBeenCalledWith({ input: { id: "amb_1", status: "ended" } })
    expect(res.json.mock.calls[0][0].ambassador).toMatchObject({ status: "ended", promotion_status: "inactive" })
  })
})

describe("POST /admin/ambassadors/:id/payouts", () => {
  it("records the payout and answers 201 with plain numbers", async () => {
    const run = jest.fn().mockResolvedValue({
      result: {
        id: "ambpay_1",
        ambassador_id: "amb_1",
        period: "2026-11",
        amount: { value: "25.5", numeric_: 25.5 },
        currency_code: "usd",
        paid_at: "2026-12-03T00:00:00.000Z",
        reference: null,
        raw_amount: { value: "25.5" },
      },
    })
    ;(recordAmbassadorPayoutWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const body = { period: "2026-11", amount: 25.5, currency_code: "usd" }
    const res = response()

    await PAYOUT(
      asReq<Parameters<typeof PAYOUT>[0]>({ scope: {}, params: { id: "amb_1" }, validatedBody: body }),
      asRes<Parameters<typeof PAYOUT>[1]>(res)
    )

    expect(run).toHaveBeenCalledWith({ input: { ambassador_id: "amb_1", ...body } })
    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json.mock.calls[0][0].payout).toEqual({
      id: "ambpay_1",
      ambassador_id: "amb_1",
      period: "2026-11",
      amount: 25.5,
      currency_code: "usd",
      paid_at: "2026-12-03T00:00:00.000Z",
      reference: null,
    })
  })
})

describe("GET /admin/ambassadors/report", () => {
  const report = {
    period: "2026-11",
    period_start: "2026-11-01T00:00:00.000Z",
    cutoff: "2026-12-01T00:00:00.000Z",
    as_of: null,
    ambassadors: [],
  }

  it("returns the report as JSON", async () => {
    ;(loadAmbassadorReport as jest.Mock).mockResolvedValue(report)
    const res = response()
    await REPORT(
      asReq<Parameters<typeof REPORT>[0]>({ scope: {}, validatedQuery: { period: "2026-11" } }),
      asRes<Parameters<typeof REPORT>[1]>(res)
    )
    expect(loadAmbassadorReport).toHaveBeenCalledWith({}, { period: "2026-11" })
    expect(res.json).toHaveBeenCalledWith({ report })
  })

  it("returns the same report as a CSV download", async () => {
    ;(loadAmbassadorReport as jest.Mock).mockResolvedValue(report)
    const res = response()
    await REPORT_CSV(
      asReq<Parameters<typeof REPORT_CSV>[0]>({ scope: {}, validatedQuery: { period: "2026-11" } }),
      asRes<Parameters<typeof REPORT_CSV>[1]>(res)
    )
    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "text/csv; charset=utf-8")
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Disposition",
      'attachment; filename="ambassador-report-2026-11.csv"'
    )
    expect(String(res.send.mock.calls[0][0]).startsWith("row_type,ambassador_id,")).toBe(true)
  })
})
