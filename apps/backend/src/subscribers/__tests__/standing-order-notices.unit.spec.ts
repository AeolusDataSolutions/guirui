import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import { StandingOrderEvents } from "../../utils/standing-order/event-names"
import { dispatchKlaviyoEvent } from "../../utils/klaviyo"
import standingOrderNotices, { config } from "../standing-order-notices"

jest.mock("../../utils/klaviyo", () => ({ dispatchKlaviyoEvent: jest.fn().mockResolvedValue(true) }))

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

it("listens to all seven standing order events", () => {
  expect(config.event).toEqual(Object.values(StandingOrderEvents))
  expect(config.event).toHaveLength(7)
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
