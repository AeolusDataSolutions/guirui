import { MedusaError } from "@medusajs/framework/utils"
import { createApprovalsWorkflow } from "../../../../workflows/approval/workflows"
import { POST } from "../[id]/approvals/route"

jest.mock("../../../../workflows/approval/workflows", () => ({
  createApprovalsWorkflow: {
    run: jest.fn().mockResolvedValue({ result: [], errors: [] }),
  },
}))

it("rejects a non-owner before running the approval workflow", async () => {
  const graph = jest.fn().mockResolvedValue({
    data: [{ id: "cart_owner", customer_id: "cus_owner" }],
  })
  const req = {
    params: { id: "cart_owner" },
    auth_context: {
      actor_id: "cus_other",
      app_metadata: { customer_id: "cus_other" },
    },
    scope: { resolve: jest.fn().mockReturnValue({ graph }) },
  } as unknown as Parameters<typeof POST>[0]
  const res = { json: jest.fn() } as unknown as Parameters<typeof POST>[1]

  await expect(POST(req, res)).rejects.toMatchObject({
    type: MedusaError.Types.NOT_FOUND,
  })
  expect(createApprovalsWorkflow.run).not.toHaveBeenCalled()
})
