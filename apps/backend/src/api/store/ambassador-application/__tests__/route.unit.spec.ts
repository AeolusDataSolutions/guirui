import { POST } from "../route"
import { createAmbassadorApplicationWorkflow } from "../../../../workflows/ambassador/create-ambassador-application"

jest.mock("../../../../workflows/ambassador/create-ambassador-application", () => ({
  createAmbassadorApplicationWorkflow: jest.fn(),
}))

const workflowMock = createAmbassadorApplicationWorkflow as unknown as jest.Mock

const body = {
  name: "Mei Qi Zhang",
  email: "MeiQi@Example.com",
  country: "CA",
  where_you_share: "@meiqi on Instagram",
  message: "I pour it for friends every weekend.",
}

async function post(validatedBody: Record<string, unknown>) {
  const run = jest.fn().mockResolvedValue({ result: {} })
  workflowMock.mockReturnValue({ run })
  const json = jest.fn()
  const res = { status: jest.fn(() => ({ json })) }
  const req = { scope: {}, validatedBody }

  await POST(
    req as unknown as Parameters<typeof POST>[0],
    res as unknown as Parameters<typeof POST>[1]
  )

  return { run, json, res }
}

describe("POST /store/ambassador-application", () => {
  beforeEach(() => {
    workflowMock.mockReset()
  })

  it("stores nothing when the honeypot is filled", async () => {
    const { run, json, res } = await post({ ...body, company_website: "spam.example" })

    expect(workflowMock).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("stores the application with a lower-cased email and answers 201", async () => {
    const { run, json, res } = await post({ ...body, company_website: "" })

    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0][0]).toEqual({
      input: {
        name: "Mei Qi Zhang",
        email: "meiqi@example.com",
        country: "CA",
        where_you_share: "@meiqi on Instagram",
        message: "I pour it for friends every weekend.",
      },
    })
    expect(run.mock.calls[0][0].input).not.toHaveProperty("company_website")
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("leaves the message out when it is empty", async () => {
    const { run } = await post({ ...body, message: "" })
    expect(run.mock.calls[0][0].input.message).toBeUndefined()
  })

  it("lets a storage failure surface and does not answer 201", async () => {
    const run = jest.fn().mockRejectedValue(new Error("db down"))
    workflowMock.mockReturnValue({ run })
    const json = jest.fn()
    const res = { status: jest.fn(() => ({ json })) }

    await expect(
      POST(
        { scope: {}, validatedBody: body } as unknown as Parameters<typeof POST>[0],
        res as unknown as Parameters<typeof POST>[1]
      )
    ).rejects.toThrow("db down")

    expect(res.status).not.toHaveBeenCalled()
  })
})
