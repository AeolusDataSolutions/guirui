import { PARTNERSHIP_MODULE } from "../../../../modules/partnership"
import { GET } from "../route"
import { POST } from "../[id]/route"
import { updatePartnershipInquiryWorkflow } from "../../../../workflows/partnership/update-partnership-inquiry"

jest.mock("../../../../workflows/partnership/update-partnership-inquiry", () => ({
  updatePartnershipInquiryWorkflow: jest.fn(),
}))

describe("admin partnership inquiries", () => {
  it("lists inquiries newest first, filtered by status", async () => {
    const inquiries = [{ id: "pinq_1", status: "new" }]
    const listAndCountPartnershipInquiries = jest.fn().mockResolvedValue([inquiries, 1])
    const scope = {
      resolve: (key: string) =>
        key === PARTNERSHIP_MODULE ? { listAndCountPartnershipInquiries } : undefined,
    }
    const json = jest.fn()

    await GET(
      { scope, validatedQuery: { status: "new", limit: 20, offset: 40 } } as unknown as Parameters<typeof GET>[0],
      { json } as unknown as Parameters<typeof GET>[1]
    )

    expect(listAndCountPartnershipInquiries).toHaveBeenCalledWith(
      { status: "new" },
      { order: { created_at: "DESC" }, take: 20, skip: 40 }
    )
    expect(json).toHaveBeenCalledWith({ inquiries, count: 1, limit: 20, offset: 40 })
  })

  it("sets the status through the workflow", async () => {
    const run = jest.fn().mockResolvedValue({ result: { id: "pinq_1", status: "contacted" } })
    ;(updatePartnershipInquiryWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const json = jest.fn()

    await POST(
      { scope: {}, params: { id: "pinq_1" }, validatedBody: { status: "contacted" } } as unknown as Parameters<typeof POST>[0],
      { json } as unknown as Parameters<typeof POST>[1]
    )

    expect(run).toHaveBeenCalledWith({ input: { id: "pinq_1", status: "contacted" } })
    expect(json).toHaveBeenCalledWith({ inquiry: { id: "pinq_1", status: "contacted" } })
  })
})

describe("admin partnership inquiry validators", () => {
  const {
    AdminListPartnershipInquiriesQuery,
    AdminUpdatePartnershipInquiry,
  } = jest.requireActual("../../../../modules/partnership/utils/validators")

  it("applies paging defaults and rejects an unknown status", () => {
    expect(AdminListPartnershipInquiriesQuery.parse({})).toEqual({ limit: 50, offset: 0 })
    expect(AdminListPartnershipInquiriesQuery.safeParse({ status: "invited" }).success).toBe(false)
    expect(AdminListPartnershipInquiriesQuery.safeParse({ limit: "500" }).success).toBe(false)
  })

  it("only accepts a known status on update", () => {
    expect(AdminUpdatePartnershipInquiry.safeParse({ status: "declined" }).success).toBe(true)
    expect(AdminUpdatePartnershipInquiry.safeParse({ status: "invited" }).success).toBe(false)
    expect(AdminUpdatePartnershipInquiry.safeParse({}).success).toBe(false)
  })
})
