import chitChatsAutoLabel, { config } from "../chit-chats-auto-label"
import { autoBuyChitChatsLabelWorkflow } from "../../workflows/chit-chats/auto-buy-chit-chats-label"

jest.mock("../../workflows/chit-chats/auto-buy-chit-chats-label", () => ({
  autoBuyChitChatsLabelWorkflow: jest.fn(),
}))

const error = jest.fn()
const container = { resolve: () => ({ error }) } as any

beforeEach(() => jest.clearAllMocks())

it("listens to order.placed under its own subscriber id", () => {
  expect(config.event).toBe("order.placed")
  expect(config.context?.subscriberId).toBe("chit-chats-auto-label")
})

it("runs the automatic label workflow for the placed order", async () => {
  const run = jest.fn().mockResolvedValue({})
  jest.mocked(autoBuyChitChatsLabelWorkflow).mockReturnValue({ run } as never)
  await chitChatsAutoLabel({ event: { data: { id: "order_1" } }, container } as never)
  expect(run).toHaveBeenCalledWith({ input: { order_id: "order_1" } })
  expect(error).not.toHaveBeenCalled()
})

it("logs and swallows an unexpected crash so the order event is not retried", async () => {
  const run = jest.fn().mockRejectedValue(new Error("engine down"))
  jest.mocked(autoBuyChitChatsLabelWorkflow).mockReturnValue({ run } as never)
  await expect(chitChatsAutoLabel({ event: { data: { id: "order_1" } }, container } as never)).resolves.toBeUndefined()
  expect(error).toHaveBeenCalledWith(expect.stringContaining("engine down"))
})
