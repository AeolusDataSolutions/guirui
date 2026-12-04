import { POST } from "../route"
import { createPartnershipInquiryWorkflow } from "../../../../workflows/partnership/create-partnership-inquiry"

jest.mock("../../../../workflows/partnership/create-partnership-inquiry", () => ({
  createPartnershipInquiryWorkflow: jest.fn(),
}))

const workflowMock = createPartnershipInquiryWorkflow as unknown as jest.Mock

const body = {
  name: "Mei Lin Zhang",
  email: "Mei@Example.com",
  organization: "Corner Run Club",
  partnership_types: ["sampling", "creator"],
  country: "CA",
  city: "Vancouver",
  website_or_social: "@cornerrun",
  audience_reach: "1k-10k",
  timeline: "Spring",
  message: "Hello",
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

  it("stores the inquiry through the workflow", async () => {
    const { run, json, res } = await post({ ...body, company_website: "" })

    expect(run).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith({
      input: {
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
      },
    })
    expect(res.status).toHaveBeenCalledWith(201)
    expect(json).toHaveBeenCalledWith({ received: true })
  })

  it("leaves optional fields undefined when they are empty", async () => {
    const { run } = await post({ ...body, city: "", website_or_social: "", timeline: "", message: "" })

    const { input } = run.mock.calls[0][0]
    expect(input.city).toBeUndefined()
    expect(input.website_or_social).toBeUndefined()
    expect(input.timeline).toBeUndefined()
    expect(input.message).toBeUndefined()
  })
})
