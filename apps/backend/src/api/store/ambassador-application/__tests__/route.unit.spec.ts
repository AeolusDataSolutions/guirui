import { POST } from "../route"
import { klaviyoSignupWorkflow } from "../../../../workflows/klaviyo-signup"

jest.mock("../../../../workflows/klaviyo-signup", () => ({
  klaviyoSignupWorkflow: jest.fn(),
}))

const workflowMock = klaviyoSignupWorkflow as unknown as jest.Mock

const body = {
  name: "Mei Qi Zhang",
  email: "meiqi@example.com",
  country: "CA",
  where_you_share: "@meiqi on Instagram",
  message: "I pour it for friends every weekend.",
}

async function post(validatedBody: Record<string, unknown>) {
  const run = jest.fn().mockResolvedValue({})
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

  it("skips the workflow when the honeypot is filled", async () => {
    const { run, json, res } = await post({ ...body, company_website: "spam.example" })

    expect(workflowMock).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("records the event without subscribing to any list", async () => {
    const { run, json, res } = await post({ ...body, company_website: "" })

    expect(run).toHaveBeenCalledTimes(1)
    const { input } = run.mock.calls[0][0]
    expect(input).toMatchObject({
      email: "meiqi@example.com",
      source: "Ambassador application",
      subscribe: false,
      first_name: "Mei",
      last_name: "Qi Zhang",
      properties: { country: "CA" },
      event: {
        name: "Submitted Ambassador Application",
        properties: {
          name: "Mei Qi Zhang",
          country: "CA",
          where_you_share: "@meiqi on Instagram",
          message: "I pour it for friends every weekend.",
        },
      },
    })
    expect(input.event.properties).not.toHaveProperty("company_website")
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("lets a Klaviyo failure surface and does not answer 201", async () => {
    const run = jest.fn().mockRejectedValue(new Error("klaviyo down"))
    workflowMock.mockReturnValue({ run })
    const json = jest.fn()
    const res = { status: jest.fn(() => ({ json })) }

    await expect(
      POST(
        { scope: {}, validatedBody: body } as unknown as Parameters<typeof POST>[0],
        res as unknown as Parameters<typeof POST>[1]
      )
    ).rejects.toThrow("klaviyo down")

    expect(res.status).not.toHaveBeenCalled()
  })
})
