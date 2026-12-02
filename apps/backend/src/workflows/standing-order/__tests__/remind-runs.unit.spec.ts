import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../../modules/standing-order"
import standingOrdersJob from "../../../jobs/standing-orders"
import { remindDueRuns } from "../remind-runs"
import { processDueRuns } from "../process-due-runs"

jest.mock("../process-due-runs", () => ({ processDueRuns: jest.fn().mockResolvedValue(undefined) }))

const NOW = new Date("2027-01-09T20:00:00Z")

function setup(ids: string[] = ["run_1", "run_2", "run_3"]) {
  const list = jest.fn().mockResolvedValue(ids.map((id) => ({ id })))
  const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }
  const container = createMedusaContainer()
  container.register({
    [STANDING_ORDER_MODULE]: asValue({ listStandingOrderRuns: list }),
    [ContainerRegistrationKeys.LOGGER]: asValue(logger),
  })
  return { container, list, logger }
}

beforeEach(() => {
  process.env.STANDING_ORDERS_ENABLED = "true"
  jest.mocked(processDueRuns).mockClear()
})
afterAll(() => {
  delete process.env.STANDING_ORDERS_ENABLED
})

describe("remindDueRuns", () => {
  it("asks for scheduled runs shipping two to four days from today", async () => {
    const { container, list } = setup()
    await remindDueRuns(container, NOW, jest.fn().mockResolvedValue("nothing"))
    expect(list.mock.calls[0][0]).toEqual({
      status: ["scheduled"],
      ship_on: { $gte: "2027-01-11", $lte: "2027-01-13" },
    })
  })

  it("goes on with the other runs when one fails, and says which", async () => {
    const { container, logger } = setup()
    const remind = jest
      .fn()
      .mockResolvedValueOnce("reminded")
      .mockRejectedValueOnce(new Error("prices are down"))
      .mockResolvedValueOnce("reminded")
    await remindDueRuns(container, NOW, remind)
    expect(remind.mock.calls.map(([, id]) => id)).toEqual(["run_1", "run_2", "run_3"])
    expect(logger.error).toHaveBeenCalledTimes(1)
    expect(logger.error.mock.calls[0][0]).toContain("run_2")
  })

  it("does nothing while the switch is off", async () => {
    process.env.STANDING_ORDERS_ENABLED = "false"
    const { container, list } = setup()
    const remind = jest.fn()
    await remindDueRuns(container, NOW, remind)
    expect(list).not.toHaveBeenCalled()
    expect(remind).not.toHaveBeenCalled()
  })
})

describe("the standing orders job", () => {
  it("charges the due runs even when the reminders fail altogether", async () => {
    const { container, list, logger } = setup()
    list.mockRejectedValue(new Error("database is down"))
    await standingOrdersJob(container)
    expect(logger.error.mock.calls[0][0]).toContain("database is down")
    expect(processDueRuns).toHaveBeenCalledTimes(1)
  })
})
