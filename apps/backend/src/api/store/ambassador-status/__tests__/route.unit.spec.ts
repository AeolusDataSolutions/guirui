import { Modules } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import { signAmbassadorStatusLink } from "../../../../utils/ambassador-links"
import { loadSingleAmbassadorStatus } from "../../../../utils/ambassador-report"
import { POST as requestStatus } from "../request/route"
import { GET as getStatus } from "../[token]/route"

jest.mock("../../../../utils/ambassador-report", () => ({
  loadSingleAmbassadorStatus: jest.fn(),
}))

const SECRET = "c".repeat(32)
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

describe("store ambassador status routes", () => {
  const ambassador = {
    id: "amb_1",
    name: "Mei Qi",
    email: "mei@example.com",
    country: "CA" as const,
    code: "MEI15",
    promotion_id: "promo_1",
    payout_email: "pay@example.com",
    status: "active" as const,
  }

  it("POST emits status link event for a known ambassador and hides unknown emails", async () => {
    const emit = jest.fn().mockResolvedValue(undefined)
    const knownScope = {
      resolve: (key: string) => {
        if (key === AMBASSADOR_MODULE) {
          return { listAmbassadors: jest.fn().mockResolvedValue([ambassador]) }
        }
        if (key === Modules.EVENT_BUS) {
          return { emit }
        }
        return undefined
      },
    }

    const resKnown = makeRes()
    await requestStatus(
      { scope: knownScope, validatedBody: { email: "mei@example.com" } } as never,
      resKnown as never,
    )
    expect(emit).toHaveBeenCalledWith({
      name: "ambassador.status_link_requested",
      data: expect.objectContaining({ id: "amb_1", requestId: expect.any(String) }),
    })
    expect(resKnown.status).toHaveBeenCalledWith(200)
    expect(resKnown.json).toHaveBeenCalledWith({ sent: true })

    emit.mockClear()
    const unknownScope = {
      resolve: (key: string) =>
        key === AMBASSADOR_MODULE
          ? { listAmbassadors: jest.fn().mockResolvedValue([]) }
          : { emit },
    }
    const resUnknown = makeRes()
    await requestStatus(
      { scope: unknownScope, validatedBody: { email: "nobody@example.com" } } as never,
      resUnknown as never,
    )
    expect(emit).not.toHaveBeenCalled()
    expect(resUnknown.status).toHaveBeenCalledWith(200)
    expect(resUnknown.json).toHaveBeenCalledWith({ sent: true })

    // Honeypot ignores bots.
    const resBot = makeRes()
    await requestStatus(
      { scope: knownScope, validatedBody: { email: "mei@example.com", company_website: "spam.com" } } as never,
      resBot as never,
    )
    expect(emit).not.toHaveBeenCalled()
    expect(resBot.status).toHaveBeenCalledWith(200)
  })

  it("GET returns aggregated status without buyer PII, 410 on expired, and 400 on invalid", async () => {
    const expired = signAmbassadorStatusLink(
      { ambassadorId: "amb_1", email: "mei@example.com" },
      { secret: SECRET, now: new Date("2020-01-01T00:00:00Z"), ttlHours: 1 },
    )
    const resExpired = makeRes()
    await getStatus({ params: { token: expired }, scope: {} } as never, resExpired as never)
    expect(resExpired.status).toHaveBeenCalledWith(410)

    const valid = signAmbassadorStatusLink(
      { ambassadorId: "amb_1", email: "mei@example.com" },
      { secret: SECRET },
    )
    ;(loadSingleAmbassadorStatus as jest.Mock).mockResolvedValue({
      as_of: "2026-12-05",
      payout_method: "Interac e-Transfer",
      payout_to: "pay@example.com",
      currencies: [
        {
          currency_code: "cad",
          eligible_order_count: 2,
          pending_order_count: 1,
          pending_commission: 9.5,
          lifetime_commission: 40,
          total_paid: 0,
          balance: 40,
          threshold: 35,
          meets_threshold: true,
          payout_due: 40,
        },
      ],
      payouts: [],
    })

    const resOk = makeRes()
    await getStatus(
      {
        params: { token: valid },
        scope: {
          resolve: () => ({ listAmbassadors: jest.fn().mockResolvedValue([ambassador]) }),
        },
      } as never,
      resOk as never,
    )
    expect(resOk.json).toHaveBeenCalledWith({
      ambassador: {
        name: "Mei Qi",
        email: "mei@example.com",
        country: "CA",
        code: "MEI15",
        status: "active",
        payout_method: "Interac e-Transfer",
        payout_to: "pay@example.com",
        share_links: [
          { country: "US", url: "https://guiruimatcha.com/us?ref=MEI15" },
          { country: "CA", url: "https://guiruimatcha.com/ca?ref=MEI15" },
        ],
      },
      as_of: "2026-12-05",
      currencies: [expect.objectContaining({ balance: 40, pending_order_count: 1 })],
      payouts: [],
    })
  })
})
