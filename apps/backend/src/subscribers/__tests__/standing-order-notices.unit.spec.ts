import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import { StandingOrderEvents } from "../../utils/standing-order/event-names"
import { dispatchKlaviyoEvent } from "../../utils/klaviyo"
import standingOrderNotices, { config } from "../standing-order-notices"

jest.mock("../../utils/klaviyo", () => ({ dispatchKlaviyoEvent: jest.fn().mockResolvedValue(true) }))

beforeEach(() => jest.mocked(dispatchKlaviyoEvent).mockClear())

const setup = (listStandingOrders: jest.Mock) => {
  const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }
  const container = createMedusaContainer()
  container.register({
    [STANDING_ORDER_MODULE]: asValue({ listStandingOrders }),
    [ContainerRegistrationKeys.QUERY]: asValue({ graph: jest.fn() }),
    [ContainerRegistrationKeys.LOGGER]: asValue(logger),
  })
  return { container, logger }
}

const handle = (container: unknown) =>
  standingOrderNotices({
    event: { name: StandingOrderEvents.Held, data: { id: "sord_1", run_id: "sorun_1" } },
    container,
  } as never)

it("listens to all eight standing order events", () => {
  expect(config.event).toEqual(Object.values(StandingOrderEvents))
  expect(config.event).toHaveLength(8)
})

it("tells the owner when a standing order was not started, reading no standing order", async () => {
  const listStandingOrders = jest.fn()
  const { container } = setup(listStandingOrders)
  const saved = process.env.WHOLESALE_NOTIFY_EMAIL
  process.env.WHOLESALE_NOTIFY_EMAIL = "owner@example.com"
  try {
    await standingOrderNotices({
      event: { name: StandingOrderEvents.NotStarted, data: { order_id: "order_1", reason: "switch_off" } },
      container,
    } as never)
  } finally {
    if (saved === undefined) delete process.env.WHOLESALE_NOTIFY_EMAIL
    else process.env.WHOLESALE_NOTIFY_EMAIL = saved
  }
  expect(listStandingOrders).not.toHaveBeenCalled()
  expect(dispatchKlaviyoEvent).toHaveBeenCalledTimes(1)
  expect(jest.mocked(dispatchKlaviyoEvent).mock.calls[0][0]).toMatchObject({
    metricName: "Standing Order Not Started",
    profile: { email: "owner@example.com" },
    uniqueId: "not_started:order_1",
  })
})

it("logs and returns when something fails, and sends nothing", async () => {
  const { container, logger } = setup(jest.fn().mockRejectedValue(new Error("database is down")))
  await expect(handle(container)).resolves.toBeUndefined()
  expect(logger.error).toHaveBeenCalledTimes(1)
  expect(dispatchKlaviyoEvent).not.toHaveBeenCalled()
})

it("logs and returns when the order is gone", async () => {
  const { container, logger } = setup(jest.fn().mockResolvedValue([]))
  await expect(handle(container)).resolves.toBeUndefined()
  expect(logger.warn).toHaveBeenCalledTimes(1)
  expect(dispatchKlaviyoEvent).not.toHaveBeenCalled()
})
