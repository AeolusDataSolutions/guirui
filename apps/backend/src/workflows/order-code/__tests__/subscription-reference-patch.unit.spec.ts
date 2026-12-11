import { createRequire } from "module"
import path from "path"
import { asValue } from "@medusajs/framework/awilix"
import { createMedusaContainer } from "@medusajs/framework/utils"
import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

// Covers the pnpm patch on @reorderjs/reorder (patches/@reorderjs__reorder@1.1.1.patch):
// a new subscription is named SUB-<order code without GR-> and falls back to the
// plugin's own SUB-<display id> when no code can be had.
const req = createRequire(__filename)
const pkgDir = path.dirname(req.resolve("@reorderjs/reorder/package.json"))
const { createSubscriptionRecordStep } = req(
  path.join(pkgDir, ".medusa/server/src/workflows/steps/create-subscription-record.js"),
)

const input = {
  order_id: "order_9",
  order_display_id: 77,
  customer_id: "cus_1",
  cart_id: "cart_1",
  product_id: "prod_1",
  variant_id: "var_1",
  frequency_interval: "week",
  frequency_value: 4,
  started_at: new Date().toISOString(),
  next_renewal_at: null,
  is_trial: false,
  trial_ends_at: null,
  customer_snapshot: {},
  product_snapshot: {},
  pricing_snapshot: {},
  shipping_address: null,
  payment_context: {},
}

const testWorkflow = createWorkflow("test-create-subscription-record", function (i: any) {
  return new WorkflowResponse(createSubscriptionRecordStep(i))
})

function run(engineRun?: (name: string, opts: any) => Promise<unknown>, orderInput: Record<string, unknown> = input) {
  const createSubscriptions = jest.fn(async (data: any) => ({ id: "sub_1", ...data }))
  const container = createMedusaContainer()
  container.register({ subscription: asValue({ createSubscriptions }) })
  const run = engineRun ? jest.fn(engineRun) : undefined
  if (run) container.register({ workflows: asValue({ run }) })
  const execute = async () => (await testWorkflow(container).run({ input: orderInput as any })).result as any
  return { createSubscriptions, run, execute }
}

describe("subscription reference from the order code (reorder patch)", () => {
  it.each([
    ["GR-XGTM4D", "SUB-XGTM4D"],
    ["gr-xgtm4d", "SUB-XGTM4D"],
  ])("turns order code %s into %s", async (code, expected) => {
    const { createSubscriptions, run, execute } = run_(async () => ({ result: { code } }))
    const result = await execute()
    expect(run).toHaveBeenCalledWith("ensure-order-code", expect.objectContaining({ input: { order_id: "order_9" } }))
    expect(createSubscriptions.mock.calls[0][0].reference).toBe(expected)
    expect(result.reference).toBe(expected)
  })

  it.each([
    ["the workflow engine is missing", undefined],
    [
      "the ensure workflow fails",
      async () => {
        throw new Error("boom")
      },
    ],
    ["the result has no code", async () => ({ result: {} })],
    ["the code is malformed", async () => ({ result: { code: "XGTM4D" } })],
    ["the code is just the prefix", async () => ({ result: { code: "GR-" } })],
  ])("keeps SUB-<display id> when %s", async (_label, engineRun) => {
    const { createSubscriptions, execute } = run_(engineRun as any)
    const result = await execute()
    expect(createSubscriptions.mock.calls[0][0].reference).toBe("SUB-77")
    expect(result.reference).toBe("SUB-77")
  })

  it("falls back to SUB-<order id> without a display id", async () => {
    const { createSubscriptions, execute } = run_(undefined, { ...input, order_display_id: null })
    await execute()
    expect(createSubscriptions.mock.calls[0][0].reference).toBe("SUB-order_9")
  })
})

function run_(...args: Parameters<typeof run>) {
  return run(...args)
}
