import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { createRequire } from "module"
import path from "path"
import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { buildWholesaleWorld, placeOrderThrough } from "../../utils/wholesale-world"

jest.setTimeout(240_000)

// The pnpm-patched @reorderjs/reorder step, run against the real container, workflow
// engine and order-code module: a new subscription gets SUB-<order code without GR->,
// and subscriptions created before keep the reference they were given.
const req = createRequire(__filename)
const pkgDir = path.dirname(req.resolve("@reorderjs/reorder/package.json"))
const { createSubscriptionRecordStep } = req(
  path.join(pkgDir, ".medusa/server/src/workflows/steps/create-subscription-record.js"),
)
const createRecord = createWorkflow("it-create-subscription-record", function (input: any) {
  return new WorkflowResponse(createSubscriptionRecordStep(input))
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: Awaited<ReturnType<typeof buildWholesaleWorld>>

    const place = (n: number) =>
      placeOrderThrough({
        api,
        regionId: world.regionId,
        headers: world.retail.headers,
        email: `subref-${Date.now()}-${n}@example.com`,
        variantId: world.retail.variantId,
        shippingOptionId: world.wholesale.shippingOptionId,
      })

    const stepInput = (order: { id: string; display_id: number }) => ({
      order_id: order.id,
      order_display_id: order.display_id,
      customer_id: "cus_it",
      cart_id: `cart_${order.id}`,
      frequency_interval: "week",
      frequency_value: 4,
      started_at: new Date().toISOString(),
      next_renewal_at: new Date(Date.now() + 86400000).toISOString(),
      is_trial: false,
      trial_ends_at: null,
      customer_snapshot: {},
      product_snapshot: { product_id: "prod_it", variant_id: "variant_it" },
      pricing_snapshot: {},
      shipping_address: { address_1: "1 Test St" },
      payment_context: {},
    })

    beforeAll(async () => {
      await createAdminUser(adminHeaders, getContainer())
      world = await buildWholesaleWorld({ api, adminHeaders, container: getContainer() })
    })

    it("names a new subscription after the order code and leaves older references alone", async () => {
      const container = getContainer()
      const subscriptions = container.resolve<any>("subscription")
      const legacy = await subscriptions.createSubscriptions({
        reference: "SUB-5",
        status: "active",
        customer_id: "cus_old",
        cart_id: "cart_old",
        product_id: "prod_it",
        variant_id: "variant_it",
        frequency_interval: "week",
        frequency_value: 4,
        started_at: new Date(),
        next_renewal_at: new Date(Date.now() + 86400000),
        is_trial: false,
        customer_snapshot: {},
        product_snapshot: {},
        pricing_snapshot: {},
        shipping_address: { address_1: "1 Test St" },
        payment_context: {},
        metadata: {},
      })

      const order = await place(1)
      const { result } = await createRecord(container).run({ input: stepInput(order) })

      const code = (await container.resolve<any>("orderCode").listOrderCodes({ order_id: order.id }))[0].code as string
      expect(code).toMatch(/^GR-[0-9A-HJKMNP-TV-Z]{6}$/)
      expect(result.reference).toBe(`SUB-${code.slice(3)}`)
      expect((await subscriptions.retrieveSubscription(result.id)).reference).toBe(`SUB-${code.slice(3)}`)
      expect((await subscriptions.retrieveSubscription(legacy.id)).reference).toBe("SUB-5")
    })
  },
})
