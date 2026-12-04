import { asValue } from "@medusajs/framework/awilix"
import { createHash } from "node:crypto"
import { ContainerRegistrationKeys, createMedusaContainer, Modules } from "@medusajs/framework/utils"
import { COMPANY_MODULE } from "../../../modules/company"
import { rejectCompanyWorkflow } from "../reject-company"
import { approveCompanyWorkflow } from "../approve-company"
import { suspendCompanyWorkflow } from "../suspend-company"

function setup() {
  const company = {
    id: "comp_1",
    status: "approved",
    notes: "Internal approval notes for staff only",
  }
  const emit = jest.fn().mockResolvedValue(undefined)
  const container = createMedusaContainer()
  container.register({
    [COMPANY_MODULE]: asValue({
      retrieveCompany: async () => company,
      listCompanies: async () => [company],
      updateCompanies: async (update: Partial<typeof company>) => ({ ...company, ...update }),
    }),
    [ContainerRegistrationKeys.QUERY]: asValue({ graph: async () => ({ data: [company] }) }),
    [Modules.EVENT_BUS]: asValue({
      emit,
      releaseGroupedEvents: async () => undefined,
      clearGroupedEvents: async () => undefined,
    }),
  })
  return { company, container, emit }
}

it.each([
  ["Company outside service area", { id: "comp_1", decisionAt: expect.any(String), reasonDigest: createHash("sha256").update("Company outside service area").digest("hex") }],
  [undefined, { id: "comp_1", decisionAt: expect.any(String) }],
])("emits the rejection event for reason %s", async (reason, expectedData) => {
  const { company, container, emit } = setup()
  await rejectCompanyWorkflow(container).run({
    input: { company_id: company.id, rejected_by: "user_1", reason },
  })

  expect(emit).toHaveBeenCalledWith([
    expect.objectContaining({ name: "company.rejected", data: expectedData }),
  ])
})

it("emits the stated reason for a suspension", async () => {
  const { company, container, emit } = setup()
  const reason = "Temporary account suspension"
  await suspendCompanyWorkflow(container).run({
    input: { company_id: company.id, suspended_by: "user_1", reason },
  })

  expect(emit).toHaveBeenCalledWith([
    expect.objectContaining({ name: "company.suspended", data: { id: company.id, reason } }),
  ])
})

it("emits the persisted approval occurrence", async () => {
  const { company, container, emit } = setup()
  company.status = "rejected"
  const { result } = await approveCompanyWorkflow(container).run({
    input: { company_id: company.id, approved_by: "user_1" },
  })

  expect(emit).toHaveBeenCalledWith([
    expect.objectContaining({
      name: "company.approved",
      data: { id: company.id, decisionAt: new Date(result.approved_at!).toISOString() },
    }),
  ])
})
