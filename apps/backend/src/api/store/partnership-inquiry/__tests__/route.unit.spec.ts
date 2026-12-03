import { POST } from "../route"
import { klaviyoSignupWorkflow } from "../../../../workflows/klaviyo-signup"

jest.mock("../../../../workflows/klaviyo-signup", () => ({
  klaviyoSignupWorkflow: jest.fn(),
}))

const workflowMock = klaviyoSignupWorkflow as unknown as jest.Mock

const body = {
  name: "Mei Lin Zhang",
  email: "mei@example.com",
  organization: "Corner Run Club",
  partnership_types: ["sampling", "creator"],
  country: "CA",
  city: "Vancouver",
  website_or_social: "@cornerrun",
  audience_reach: "1k-10k",
  timeline: "Spring",
  message: "Hello",
  marketing_consent: true,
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

describe("POST /store/partnership-inquiry", () => {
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

  it("runs the Klaviyo workflow and records the event otherwise", async () => {
    const { run, json, res } = await post({ ...body, company_website: "" })

    expect(run).toHaveBeenCalledTimes(1)
    const { input } = run.mock.calls[0][0]
    expect(input).toMatchObject({
      email: "mei@example.com",
      source: "Partnership inquiry",
      list: "newsletter",
      subscribe: true,
      first_name: "Mei",
      last_name: "Lin Zhang",
      properties: {
        partner_type: "partner",
        organization: "Corner Run Club",
        country: "CA",
        city: "Vancouver",
      },
      event: {
        name: "Submitted Partnership Inquiry",
        properties: {
          partnership_types: ["sampling", "creator"],
          audience_reach: "1k-10k",
          message: "Hello",
        },
      },
    })
    expect(input.event.properties).not.toHaveProperty("company_website")
    expect(input.event.properties).not.toHaveProperty("marketing_consent")
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })
})
