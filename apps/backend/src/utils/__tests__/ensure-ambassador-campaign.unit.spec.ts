import { createCampaignsWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensureAmbassadorCampaign } from "../ensure-ambassador-campaign"

jest.mock("@medusajs/medusa/core-flows", () => ({ createCampaignsWorkflow: jest.fn() }))

function setup(existing: unknown[]) {
  const logger = { info: jest.fn() }
  const graph = jest.fn().mockResolvedValue({ data: existing })
  const container = {
    resolve: (key: string) => (key === ContainerRegistrationKeys.LOGGER ? logger : { graph }),
  }
  const run = jest.fn().mockResolvedValue({ result: [{ id: "camp_new" }] })
  ;(createCampaignsWorkflow as unknown as jest.Mock).mockReturnValue({ run })
  return { container: container as never, logger, graph, run }
}

describe("ensureAmbassadorCampaign", () => {
  beforeEach(() => (createCampaignsWorkflow as unknown as jest.Mock).mockReset())

  it("creates the campaign with a one-use-per-email budget when it is missing", async () => {
    const { container, run, graph } = setup([])
    const result = await ensureAmbassadorCampaign(container)

    expect(graph).toHaveBeenCalledWith(
      expect.objectContaining({ entity: "campaign", filters: { campaign_identifier: "ambassador-pilot" } })
    )
    expect(run).toHaveBeenCalledWith({
      input: {
        campaignsData: [
          {
            name: "Ambassador pilot",
            campaign_identifier: "ambassador-pilot",
            budget: { type: "use_by_attribute", attribute: "customer_email", limit: 1 },
          },
        ],
      },
    })
    expect(result).toEqual({ created: true, id: "camp_new" })
  })

  it("leaves an existing campaign alone and logs what it has", async () => {
    const { container, run, logger } = setup([
      {
        id: "camp_old",
        name: "Ambassador pilot (edited)",
        campaign_identifier: "ambassador-pilot",
        budget: { type: "use_by_attribute", attribute: "customer_email", limit: 2, used: 3 },
      },
    ])
    const result = await ensureAmbassadorCampaign(container)

    expect(run).not.toHaveBeenCalled()
    expect(result).toEqual({ created: false, id: "camp_old" })
    const message = logger.info.mock.calls[0][0] as string
    expect(message).toContain("Ambassador pilot (edited)")
    expect(message).toContain("limit 2")
    expect(message).toContain("Left unchanged")
  })

  it("says so when the existing campaign has no budget", async () => {
    const { container, logger } = setup([{ id: "camp_old", name: "X", budget: null }])
    await ensureAmbassadorCampaign(container)
    expect(logger.info.mock.calls[0][0]).toContain("no budget")
  })
})
