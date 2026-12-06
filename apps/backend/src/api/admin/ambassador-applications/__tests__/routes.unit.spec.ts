import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import { GET } from "../route"
import { POST } from "../[id]/route"
import { updateAmbassadorApplicationWorkflow } from "../../../../workflows/ambassador/update-ambassador-application"

jest.mock("../../../../workflows/ambassador/update-ambassador-application", () => ({
  updateAmbassadorApplicationWorkflow: jest.fn(),
}))

describe("admin ambassador applications", () => {
  it("lists applications newest first, filtered by status", async () => {
    const applications = [{ id: "ambapp_1", status: "new" }]
    const listAndCountAmbassadorApplications = jest.fn().mockResolvedValue([applications, 1])
    const scope = {
      resolve: (key: string) =>
        key === AMBASSADOR_MODULE ? { listAndCountAmbassadorApplications } : undefined,
    }
    const json = jest.fn()

    await GET(
      { scope, validatedQuery: { status: "new", limit: 20, offset: 40 } } as unknown as Parameters<typeof GET>[0],
      { json } as unknown as Parameters<typeof GET>[1]
    )

    expect(listAndCountAmbassadorApplications).toHaveBeenCalledWith(
      { status: "new" },
      { order: { created_at: "DESC" }, take: 20, skip: 40 }
    )
    expect(json).toHaveBeenCalledWith({ applications, count: 1, limit: 20, offset: 40 })
  })

  it("sets the status through the workflow", async () => {
    const run = jest.fn().mockResolvedValue({ result: { id: "ambapp_1", status: "invited" } })
    ;(updateAmbassadorApplicationWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const json = jest.fn()

    await POST(
      { scope: {}, params: { id: "ambapp_1" }, validatedBody: { status: "invited" } } as unknown as Parameters<typeof POST>[0],
      { json } as unknown as Parameters<typeof POST>[1]
    )

    expect(run).toHaveBeenCalledWith({ input: { id: "ambapp_1", status: "invited" } })
    expect(json).toHaveBeenCalledWith({ application: { id: "ambapp_1", status: "invited" } })
  })

  it("passes notify: false through to the workflow when requested", async () => {
    const run = jest.fn().mockResolvedValue({ result: { id: "ambapp_1", status: "invited" } })
    ;(updateAmbassadorApplicationWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const json = jest.fn()

    await POST(
      { scope: {}, params: { id: "ambapp_1" }, validatedBody: { status: "invited", notify: false } } as unknown as Parameters<typeof POST>[0],
      { json } as unknown as Parameters<typeof POST>[1]
    )

    expect(run).toHaveBeenCalledWith({ input: { id: "ambapp_1", status: "invited", notify: false } })
  })
})
