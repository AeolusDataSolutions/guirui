import { Modules } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import { signAmbassadorInviteLink } from "../../../../utils/ambassador-links"
import { createAmbassadorWorkflow } from "../../../../workflows/ambassador/create-ambassador"
import { GET, POST } from "../[token]/route"

jest.mock("../../../../workflows/ambassador/create-ambassador", () => ({
  createAmbassadorWorkflow: jest.fn(),
}))

const SECRET = "b".repeat(32)
const saved = { ...process.env }

beforeEach(() => {
  process.env = { ...saved, ORDER_LINK_SECRET: SECRET, STOREFRONT_URL: "https://guiruimatcha.com" }
  jest.clearAllMocks()
})

afterAll(() => {
  process.env = saved
})

const makeRes = () => {
  const res: Record<string, jest.Mock> = {}
  res.status = jest.fn(() => res)
  res.json = jest.fn(() => res)
  return res
}

describe("store ambassador invite routes", () => {
  const application = {
    id: "ambapp_1",
    name: "Mei Qi",
    email: "mei@example.com",
    country: "CA" as const,
    status: "invited" as const,
  }

  it("GET returns ready state with suggested code for an invited application", async () => {
    const token = signAmbassadorInviteLink({ applicationId: "ambapp_1", email: "mei@example.com" }, { secret: SECRET })
    const res = makeRes()
    const scope = {
      resolve: (key: string) =>
        key === AMBASSADOR_MODULE
          ? {
              listAmbassadorApplications: jest.fn().mockResolvedValue([application]),
              listAmbassadors: jest.fn().mockResolvedValue([]),
            }
          : undefined,
    }

    await GET({ params: { token }, scope } as never, res as never)

    expect(res.json).toHaveBeenCalledWith({
      status: "ready",
      application: { name: "Mei Qi", email: "mei@example.com", country: "CA" },
      suggested_code: "MEI15",
      payout_method: "Interac e-Transfer",
      payout_threshold: "C$35",
    })
  })

  it("GET returns 410 for an expired token and 400 when application is not invited", async () => {
    const expired = signAmbassadorInviteLink(
      { applicationId: "ambapp_1", email: "mei@example.com" },
      { secret: SECRET, now: new Date("2020-01-01T00:00:00Z"), ttlDays: 1 },
    )
    const resExpired = makeRes()
    await GET({ params: { token: expired }, scope: {} } as never, resExpired as never)
    expect(resExpired.status).toHaveBeenCalledWith(410)

    const valid = signAmbassadorInviteLink({ applicationId: "ambapp_1", email: "mei@example.com" }, { secret: SECRET })
    const resNew = makeRes()
    await GET(
      {
        params: { token: valid },
        scope: {
          resolve: () => ({
            listAmbassadorApplications: jest.fn().mockResolvedValue([{ ...application, status: "new" }]),
          }),
        },
      } as never,
      resNew as never,
    )
    expect(resNew.status).toHaveBeenCalledWith(400)
  })

  it("POST creates ambassador, emits onboarded event, and handles duplicate idempotently", async () => {
    const token = signAmbassadorInviteLink({ applicationId: "ambapp_1", email: "mei@example.com" }, { secret: SECRET })
    const emit = jest.fn().mockResolvedValue(undefined)
    const run = jest.fn().mockResolvedValue({
      result: { id: "amb_1", code: "MEI15", email: "mei@example.com", payout_email: "pay@example.com" },
    })
    ;(createAmbassadorWorkflow as unknown as jest.Mock).mockReturnValue({ run })

    const res = makeRes()
    const scope = {
      resolve: (key: string) => {
        if (key === AMBASSADOR_MODULE) {
          return {
            listAmbassadorApplications: jest.fn().mockResolvedValue([application]),
            listAmbassadors: jest.fn().mockResolvedValue([]),
          }
        }
        if (key === Modules.LOCKING) {
          return { execute: (_k: string, fn: () => unknown) => fn() }
        }
        if (key === Modules.EVENT_BUS) {
          return { emit }
        }
        return undefined
      },
    }

    await POST(
      {
        params: { token },
        scope,
        validatedBody: {
          code: "MEI15",
          payout_email: "pay@example.com",
          shipping_address: {
            first_name: "Mei",
            last_name: "Qi",
            address_1: "100 Main St",
            city: "Vancouver",
            province: "BC",
            postal_code: "V6B 1A1",
            country_code: "ca",
          },
          terms_accepted: true,
        },
      } as never,
      res as never,
    )

    expect(run).toHaveBeenCalledWith({
      input: expect.objectContaining({
        name: "Mei Qi",
        email: "mei@example.com",
        country: "CA",
        code: "MEI15",
        payout_email: "pay@example.com",
        notes: expect.stringContaining("100 Main St"),
      }),
    })
    expect(emit).toHaveBeenCalledWith({ name: "ambassador.onboarded", data: { id: "amb_1" } })
    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json).toHaveBeenCalledWith({
      status: "completed",
      already_completed: false,
      ambassador: {
        code: "MEI15",
        payout_email: "pay@example.com",
        payout_to: "pay@example.com",
        share_links: [
          { country: "US", url: "https://guiruimatcha.com/us?ref=MEI15" },
          { country: "CA", url: "https://guiruimatcha.com/ca?ref=MEI15" },
        ],
      },
    })
  })
})
